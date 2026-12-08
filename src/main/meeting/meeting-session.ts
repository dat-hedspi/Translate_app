/**
 * C07: pipeline họp realtime. Âm thanh → Soniox (nhận dạng + dịch trong cùng luồng, ADR-003/004) → lưu → sự kiện UI.
 * - FR-MEET-008..014: Đang họp ⇄ Tạm dừng, Gián đoạn, Kết thúc (máy trạng thái ở `@shared/meeting-state`).
 * - FR-MEET-009: tạm dừng thì dừng thu âm và đóng phiên Soniox, không gửi âm thanh nữa.
 * - FR-MEET-012: đảo chiều không cần mở lại phiên vì Soniox dịch hai chiều (`two_way`); chỉ đổi câu nào được hiện bản dịch.
 * - FR-MEET-013: đổi nguồn âm mở lại thu âm + phiên nhận dạng, vẫn ghi vào cùng cuộc họp.
 * - FR-TRN-009: câu thuộc ngôn ngữ nguồn → dịch; ngôn ngữ đích hoặc ngôn ngữ khác → "Không dịch" (`skipped`).
 * - FR-SPK-001/004/005: nhãn người nói theo kênh (`mic:1`, `system:2`), nguồn âm từng câu, null = Không xác định.
 * - FR-GLO-008: sửa từ điển trong lúc họp → mở lại phiên nhận dạng với danh sách từ mới, câu sau dùng từ mới.
 * Không ghi nội dung câu, tên cuộc họp hay key vào log.
 */
import { kindsForMode, type AudioSourceKind } from '@shared/audio/types';
import type { StartCaptureResult } from '@shared/ipc-contract';
import { CAPTURE_MODES, type MeetingSummary } from '@shared/meeting';
import type {
  ChangeSourceInput,
  LiveSegment,
  MeetingClock,
  MeetingLiveEvent,
  SessionResult,
} from '@shared/meeting-live';
import { nextMeetingState, type MeetingAction } from '@shared/meeting-state';
import type { Repositories } from '../storage';
import type { Meeting, Segment } from '../storage/types';
import type { SttErrorCode, SttEvent, SttProvider, SttSegmentEvent, SttSession } from '../providers/stt/types';
import { toSummary } from './meeting-setup';
import { TranslationAligner } from './translation-aligner';

/** FR-TRN-013: ngưỡng độ tin cậy, dưới mức này câu được đánh "có thể chưa chính xác". Chỉnh sau khi dùng thật. */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;
/** Giới hạn số thuật ngữ gửi kèm phiên nhận dạng. */
const MAX_PHRASES = 500;

/** Phần của `AudioCaptureService` mà phiên họp cần. */
export interface AudioPort {
  start(req: { mode: Meeting['audioMode'] }): Promise<StartCaptureResult>;
  stop(): Promise<void>;
  on(event: 'frame', listener: (e: { kind: AudioSourceKind; pcm: Int16Array }) => void): () => void;
  on(event: 'device-lost', listener: (e: { kind: AudioSourceKind }) => void): () => void;
}

export interface MeetingSessionDeps {
  repos: Repositories | null;
  audio: AudioPort;
  /** null khi chưa có key Soniox. */
  createProvider(): SttProvider | null;
  emit(e: MeetingLiveEvent): void;
  now(): number;
  /** C19: một câu vừa có bản dịch máy (để gom lô kiểm tra theo ngữ cảnh). */
  onTranslated?(meetingId: string): void;
  /** C19 / C12: cuộc họp vừa kết thúc (kiểm tra bù rồi tạo memo). */
  onEnded?(meetingId: string): void;
}

interface Channel {
  kind: AudioSourceKind;
  stt: SttSession;
  aligner: TranslationAligner;
  /** Mốc thời gian họp (ms) lúc mở phiên; thời gian Soniox tính từ đầu phiên. */
  offsetMs: number;
  /** Câu ngôn ngữ đích: Soniox vẫn dịch (two_way) nhưng bản dịch bị bỏ. */
  discard: Set<number>;
  partialText: string;
  unsubs: (() => void)[];
}

interface Live {
  meeting: Meeting;
  channels: Map<AudioSourceKind, Channel>;
  audioUnsubs: (() => void)[];
  /** Thời gian họp đã tích lũy (không tính lúc tạm dừng) và thời điểm bắt đầu đoạn đang chạy. */
  elapsedMs: number;
  runningSince: number | null;
}

type Role = 'source' | 'target' | 'other';

const base = (lang: string) => lang.split('-')[0]?.toLowerCase() ?? lang;

export function classifyLang(lang: string | null, source: string, target: string): Role {
  if (lang === null) return 'source'; // nhà cung cấp không trả ngôn ngữ: coi là lời khách nói
  if (lang === source || base(lang) === base(source)) return 'source';
  if (lang === target || base(lang) === base(target)) return 'target';
  return 'other';
}

export function toLiveSegment(s: Segment): LiveSegment {
  return {
    id: s.id,
    tStartMs: s.tStartMs,
    tEndMs: s.tEndMs,
    sourceChannel: s.sourceChannel,
    speakerLabel: s.speakerLabel,
    lang: s.lang,
    text: s.textEdited ?? s.text,
    lowConfidence: s.lowConfidence,
    translationState: s.translationState,
    translation: s.translationEdited ?? s.translation,
    important: s.important,
    verifyStatus: s.verifyStatus,
    translationMt: s.translationMt,
  };
}

export class MeetingSessionManager {
  private live: Live | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly deps: MeetingSessionDeps) {}

  /** FR-MEET-018: có cuộc họp Đang họp / Tạm dừng đang mở trên màn hình. */
  hasOpenMeeting(): boolean {
    const s = this.live?.meeting.status;
    return s === 'active' || s === 'paused';
  }

  currentMeetingId(): string | null {
    return this.live?.meeting.id ?? null;
  }

  /** Mở màn họp cho cuộc họp chưa kết thúc; đang họp thì bắt đầu thu âm (FR-MEET-008). */
  open(id: unknown): Promise<SessionResult> {
    return this.serial(async () => {
      const repos = this.deps.repos;
      if (!repos || typeof id !== 'string') return { ok: false, reason: 'not-found' };
      const meeting = repos.meetings.get(id);
      if (!meeting) return { ok: false, reason: 'not-found' };
      if (meeting.status === 'ended') return { ok: false, reason: 'ended' };
      if (this.live && this.live.meeting.id !== id) return { ok: false, reason: 'busy' };
      if (this.live) {
        // Mở lại màn họp (renderer đã tắt nguồn thu của nó khi rời màn): mở lại thu âm cho cuộc họp đang chạy.
        if (this.live.meeting.status !== 'active') return this.result(null);
        await this.stopPipeline();
        return this.startPipeline();
      }

      this.live = {
        meeting,
        channels: new Map(),
        audioUnsubs: [],
        elapsedMs: this.recordedMs(meeting.id),
        runningSince: null,
      };
      if (meeting.status !== 'active') return this.result(null);
      return this.startPipeline();
    });
  }

  pause(id: unknown): Promise<SessionResult> {
    return this.transition(id, 'pause', async () => {
      await this.stopPipeline();
      this.addEvent('pause');
      return this.result(null);
    });
  }

  resume(id: unknown): Promise<SessionResult> {
    return this.transition(id, 'resume', async () => {
      this.addEvent('resume');
      return this.startPipeline();
    });
  }

  /** FR-MEET-012: câu sau dùng chiều mới, câu đã hiện giữ nguyên. */
  swap(id: unknown): Promise<SessionResult> {
    return this.serial(async () => {
      const live = this.liveFor(id);
      if (!live || !this.deps.repos) return { ok: false, reason: 'not-found' };
      const { sourceLang, targetLang } = live.meeting;
      live.meeting = this.deps.repos.meetings.setDirection(live.meeting.id, targetLang, sourceLang);
      this.addEvent('swap-direction', { from: [sourceLang, targetLang], to: [targetLang, sourceLang] });
      this.emitState();
      return this.result(null);
    });
  }

  /** FR-MEET-013: đổi nguồn âm / micro mà không kết thúc cuộc họp. */
  changeSource(id: unknown, input: unknown): Promise<SessionResult> {
    return this.serial(async () => {
      const live = this.liveFor(id);
      const repos = this.deps.repos;
      if (!live || !repos) return { ok: false, reason: 'not-found' };
      const parsed = parseSource(input);
      if (!parsed) return { ok: false, reason: 'invalid-state' };
      const running = live.meeting.status === 'active';
      if (running) await this.stopPipeline();
      live.meeting = repos.meetings.setAudio(live.meeting.id, parsed.audioMode, parsed.micDeviceId);
      this.addEvent('source-change', { audioMode: parsed.audioMode });
      this.emitState();
      return running ? this.startPipeline() : this.result(null);
    });
  }

  /** FR-MEET-014 (xác nhận ở renderer): dừng thu âm, chốt các câu còn chờ, chuyển Đã kết thúc. */
  end(id: unknown): Promise<MeetingSummary | null> {
    return this.serial(async () => {
      const repos = this.deps.repos;
      if (!repos || typeof id !== 'string') return null;
      if (this.live?.meeting.id === id) {
        await this.stopPipeline();
        this.live = null;
      }
      const m = repos.meetings.get(id);
      if (!m) return null;
      const wasEnded = m.status === 'ended';
      const ended = wasEnded ? m : repos.meetings.setStatus(id, 'ended');
      if (!wasEnded) this.deps.onEnded?.(id);
      this.deps.emit({ type: 'state', meeting: toSummary(ended), clock: { elapsedMs: 0, running: false } });
      return toSummary(ended);
    });
  }

  /** FR-GLO-008: gọi sau khi từ điển của cuộc họp đang mở bị sửa (màn từ điển ở C10). */
  refreshGlossary(): Promise<void> {
    return this.serial(async () => {
      const live = this.live;
      if (!live || live.meeting.status !== 'active') return;
      const mode = live.meeting.audioMode;
      await this.closeChannels();
      const ok = await this.openChannels(kindsForMode(mode));
      if (!ok) await this.interrupt('unknown');
    });
  }

  listSegments(id: unknown): LiveSegment[] {
    if (!this.deps.repos || typeof id !== 'string') return [];
    return this.deps.repos.segments.listByMeeting(id).map(toLiveSegment);
  }

  /** Đóng app: dừng thu âm, chốt câu còn chờ; trạng thái giữ nguyên để mở lại được (FR-MEET-016). */
  shutdown(): Promise<void> {
    return this.serial(async () => {
      await this.stopPipeline();
      this.live = null;
    });
  }

  // ---- nội bộ ----

  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private liveFor(id: unknown): Live | null {
    return this.live && this.live.meeting.id === id ? this.live : null;
  }

  private transition(id: unknown, action: MeetingAction, body: () => Promise<SessionResult>): Promise<SessionResult> {
    return this.serial(async () => {
      const live = this.liveFor(id);
      if (!live || !this.deps.repos) return { ok: false, reason: 'not-found' };
      const next = nextMeetingState(live.meeting.status, action);
      if (!next) return { ok: false, reason: 'invalid-state' };
      live.meeting = this.deps.repos.meetings.setStatus(live.meeting.id, next);
      const res = await body();
      this.emitState();
      return res;
    });
  }

  private result(capture: StartCaptureResult | null): SessionResult {
    const m = this.live?.meeting;
    if (!m) return { ok: false, reason: 'not-found' };
    return { ok: true, meeting: toSummary(m), micDeviceId: m.micDeviceId, clock: this.clock(), capture };
  }

  private emitState(): void {
    if (this.live) this.deps.emit({ type: 'state', meeting: toSummary(this.live.meeting), clock: this.clock() });
  }

  private clock(): MeetingClock {
    return { elapsedMs: Math.round(this.elapsed()), running: this.live?.runningSince != null };
  }

  /** Mốc thời gian họp hiện tại, cho ghi chú tay (FR-DSP-013). Cuộc họp không mở thì lấy sau câu / sự kiện cuối. */
  elapsedMs(meetingId: string): number {
    return this.live?.meeting.id === meetingId ? Math.round(this.elapsed()) : this.recordedMs(meetingId);
  }

  private elapsed(): number {
    const live = this.live;
    if (!live) return 0;
    return live.elapsedMs + (live.runningSince === null ? 0 : this.deps.now() - live.runningSince);
  }

  /** Mở lại cuộc họp dở: thời gian họp tiếp nối sau câu / sự kiện cuối cùng đã ghi. */
  private recordedMs(meetingId: string): number {
    const repos = this.deps.repos;
    if (!repos) return 0;
    const lastSeg = repos.segments.listByMeeting(meetingId).reduce((m, s) => Math.max(m, s.tEndMs), 0);
    const lastEvt = repos.events.list(meetingId).reduce((m, e) => Math.max(m, e.tMs), 0);
    return Math.max(lastSeg, lastEvt);
  }

  private addEvent(type: Parameters<Repositories['events']['add']>[1], data?: unknown): void {
    const live = this.live;
    if (live) this.deps.repos?.events.add(live.meeting.id, type, Math.round(this.elapsed()), data);
  }

  private async startPipeline(): Promise<SessionResult> {
    const live = this.live;
    if (!live) return { ok: false, reason: 'not-found' };
    const kinds = kindsForMode(live.meeting.audioMode);
    if (!this.deps.createProvider()) {
      await this.markInterrupted();
      return { ok: false, reason: 'no-key' };
    }
    live.runningSince = this.deps.now();
    if (!(await this.openChannels(kinds))) {
      await this.markInterrupted();
      return { ok: false, reason: 'stt-failed' };
    }
    live.audioUnsubs.push(
      this.deps.audio.on('frame', ({ kind, pcm }) => {
        const ch = this.live?.channels.get(kind);
        if (!ch) return;
        try {
          ch.stt.write(pcm);
        } catch {
          // phiên đang đóng: bỏ khung này
        }
      }),
      this.deps.audio.on('device-lost', () => void this.serial(() => this.interrupt('device-lost'))),
    );
    const capture = await this.deps.audio.start({ mode: live.meeting.audioMode });
    if (!capture.ok) {
      await this.stopPipeline();
      live.meeting = this.deps.repos?.meetings.setStatus(live.meeting.id, 'interrupted') ?? live.meeting;
    }
    return this.result(capture);
  }

  private async openChannels(kinds: AudioSourceKind[]): Promise<boolean> {
    const live = this.live;
    const provider = this.deps.createProvider();
    if (!live || !provider) return false;
    const { sourceLang, targetLang } = live.meeting;
    const phraseList = this.phraseList(live.meeting.id);
    const offsetMs = Math.round(this.elapsed());
    try {
      for (const kind of kinds) {
        const stt = await provider.start({
          languages: [sourceLang, targetLang],
          phraseList,
          translation: { type: 'two_way', languageA: sourceLang, languageB: targetLang },
        });
        const ch: Channel = {
          kind,
          stt,
          offsetMs,
          discard: new Set(),
          partialText: '',
          unsubs: [],
          aligner: new TranslationAligner((key, text, final) => this.onAligned(ch, key, text, final)),
        };
        ch.unsubs.push(
          stt.onEvent((e) => this.onSttEvent(ch, e)),
          stt.onError((err) => void this.serial(() => this.interrupt(err.code))),
        );
        live.channels.set(kind, ch);
      }
      return true;
    } catch {
      await this.closeChannels();
      return false;
    }
  }

  private async closeChannels(): Promise<void> {
    const live = this.live;
    if (!live) return;
    const channels = [...live.channels.values()];
    await Promise.all(
      channels.map(async (ch) => {
        try {
          await ch.stt.stop(); // nhà cung cấp trả nốt câu cuối trước khi đóng
        } catch {
          // phiên đã lỗi: phần còn lại chốt bằng flush bên dưới
        }
        ch.aligner.flush();
        if (ch.partialText) this.emitPartial(ch, '', '');
        for (const u of ch.unsubs) u();
      }),
    );
    live.channels.clear();
  }

  private async stopPipeline(): Promise<void> {
    const live = this.live;
    if (!live) return;
    for (const u of live.audioUnsubs) u();
    live.audioUnsubs = [];
    await this.deps.audio.stop();
    await this.closeChannels();
    if (live.runningSince !== null) {
      live.elapsedMs += this.deps.now() - live.runningSince;
      live.runningSince = null;
    }
  }

  /** Lỗi nhận dạng / mất thiết bị: dừng thu âm, chuyển Gián đoạn (chống lỗi đầy đủ ở C09). */
  private async interrupt(code: SttErrorCode | 'device-lost'): Promise<void> {
    const live = this.live;
    if (!live || live.meeting.status !== 'active') return;
    await this.stopPipeline();
    this.addEvent('disconnect', { code });
    await this.markInterrupted();
    this.deps.emit({ type: 'error', meetingId: live.meeting.id, code });
  }

  private async markInterrupted(): Promise<void> {
    const live = this.live;
    const repos = this.deps.repos;
    if (!live || !repos) return;
    if (nextMeetingState(live.meeting.status, 'interrupt')) {
      live.meeting = repos.meetings.setStatus(live.meeting.id, 'interrupted');
    }
    this.emitState();
  }

  private phraseList(meetingId: string): string[] {
    const g = this.deps.repos?.glossaries;
    if (!g) return [];
    const words = new Set<string>();
    for (const gid of g.listMeetingGlossaryIds(meetingId)) {
      for (const term of g.listTerms(gid)) words.add(term.src);
    }
    return [...words].slice(0, MAX_PHRASES);
  }

  private onSttEvent(ch: Channel, e: SttEvent): void {
    if (e.type === 'translation') {
      ch.aligner.pushTranslation(e.finalText, e.pendingText);
      // Chưa có câu nào chờ: bản dịch tạm thuộc câu đang nói (FR-TRN-006).
      if (ch.aligner.waiting === 0 && ch.partialText && e.pendingText)
        this.emitPartial(ch, ch.partialText, e.pendingText);
      return;
    }
    if (e.type === 'partial') {
      ch.partialText = e.text;
      this.emitPartial(ch, e.text, '');
      return;
    }
    this.onFinal(ch, e);
  }

  private onFinal(ch: Channel, e: SttSegmentEvent): void {
    const live = this.live;
    const repos = this.deps.repos;
    ch.partialText = '';
    this.emitPartial(ch, '', '');
    const text = e.text.trim();
    if (!live || !repos || !text) return;
    const role = classifyLang(e.lang, live.meeting.sourceLang, live.meeting.targetLang);
    const seg = repos.segments.insertFinal({
      meetingId: live.meeting.id,
      tStartMs: ch.offsetMs + Math.round(e.tStart * 1000),
      tEndMs: ch.offsetMs + Math.round(e.tEnd * 1000),
      sourceChannel: ch.kind,
      speakerLabel: e.speaker ? `${ch.kind}:${e.speaker}` : null,
      lang: e.lang,
      text,
      confidence: e.confidence,
      lowConfidence: e.confidence !== null && e.confidence < LOW_CONFIDENCE_THRESHOLD,
      translationState: role === 'source' ? 'pending' : 'skipped',
    });
    this.deps.emit({ type: 'segment', meetingId: live.meeting.id, segment: toLiveSegment(seg) });
    // Câu ngôn ngữ khác không có bản dịch từ Soniox nên không vào hàng đợi.
    if (role === 'other') return;
    if (role === 'target') ch.discard.add(seg.id);
    ch.aligner.enqueue(seg.id, text);
  }

  private onAligned(ch: Channel, key: number, text: string | null, final: boolean): void {
    if (ch.discard.has(key)) {
      if (final) ch.discard.delete(key);
      return;
    }
    const repos = this.deps.repos;
    const meetingId = this.live?.meeting.id;
    if (!repos || !meetingId) return;
    if (!final) {
      if (text) this.deps.emit({ type: 'translation-draft', meetingId, segmentId: key, text });
      return;
    }
    const seg =
      text === null
        ? repos.segments.setMachineTranslation(key, 'failed')
        : repos.segments.setMachineTranslation(key, 'done', text);
    this.deps.emit({ type: 'segment', meetingId, segment: toLiveSegment(seg) });
    if (text !== null) this.deps.onTranslated?.(meetingId);
  }

  private emitPartial(ch: Channel, text: string, translation: string): void {
    const meetingId = this.live?.meeting.id;
    if (meetingId) this.deps.emit({ type: 'partial', meetingId, channel: ch.kind, text, translation });
  }
}

function parseSource(input: unknown): ChangeSourceInput | null {
  if (typeof input !== 'object' || input === null) return null;
  const { audioMode, micDeviceId } = input as Record<string, unknown>;
  if (typeof audioMode !== 'string' || !(CAPTURE_MODES as readonly string[]).includes(audioMode)) return null;
  if (micDeviceId !== null && (typeof micDeviceId !== 'string' || micDeviceId.length > 500)) return null;
  return {
    audioMode: audioMode as ChangeSourceInput['audioMode'],
    micDeviceId: audioMode === 'system' ? null : micDeviceId,
  };
}
