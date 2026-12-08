/**
 * C07: pipeline họp realtime. Âm thanh → Soniox (nhận dạng + dịch trong cùng luồng, ADR-003/004) → lưu → sự kiện UI.
 * - FR-MEET-008..014: Đang họp ⇄ Tạm dừng, Gián đoạn, Kết thúc (máy trạng thái ở `@shared/meeting-state`).
 * - FR-MEET-009: tạm dừng thì dừng thu âm và đóng phiên Soniox, không gửi âm thanh nữa.
 * - FR-MEET-012: đảo chiều không cần mở lại phiên vì Soniox dịch hai chiều (`two_way`); chỉ đổi câu nào được hiện bản dịch.
 * - FR-MEET-013: đổi nguồn âm mở lại thu âm + phiên nhận dạng, vẫn ghi vào cùng cuộc họp.
 * - FR-TRN-009: câu thuộc ngôn ngữ nguồn → dịch; ngôn ngữ đích hoặc ngôn ngữ khác → "Không dịch" (`skipped`).
 * - FR-SPK-001/004/005: nhãn người nói theo kênh (`mic:1`, `system:2`), nguồn âm từng câu, null = Không xác định.
 * - FR-GLO-008: sửa từ điển trong lúc họp → mở lại phiên nhận dạng với danh sách từ mới, câu sau dùng từ mới.
 * C09 (chống lỗi):
 * - FR-TRN-012, 014: mất kết nối Soniox (lỗi mạng / lỗi tạm) thì vẫn thu âm, giữ tạm âm thanh trong RAM, tự thử kết nối lại.
 * - FR-TRN-015: có mạng lại thì phiên trực tiếp chạy tiếp ngay; phần đã giữ được dịch bù bằng phiên riêng (gửi nhanh hơn
 *   thời gian thực), câu chèn đúng mốc thời gian, xong thì xóa âm thanh tạm (NFR-SEC-005).
 * - FR-TRN-016: kết thúc khi còn âm thanh tạm → vẫn dịch bù khi có mạng; memo chờ `whenCaughtUp`.
 * - FR-TRN-017, NFR-REL-002: giữ tối đa 10 phút; quá thì cảnh báo, phần sau ghi sự kiện `gap`.
 * - FR-CFG-006: key bị từ chối / hết hạn mức → Gián đoạn, báo rõ; phần đã ghi giữ nguyên.
 * - FR-AUD-005: im lặng liên tục 30 giây → cảnh báo (không dừng họp). FR-AUD-006: mất thiết bị → Gián đoạn, chọn thiết bị khác.
 * - ADR-002: câu micro trùng câu âm thanh hệ thống (≤ 2 giây, gần giống) bị bỏ, giữ câu âm thanh hệ thống.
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
import { levelFromInt16 } from '@shared/audio/pcm';
import { nextMeetingState, type MeetingAction } from '@shared/meeting-state';
import type { Repositories } from '../storage';
import type { Meeting, Segment } from '../storage/types';
import type {
  SttErrorCode,
  SttEvent,
  SttProvider,
  SttSegmentEvent,
  SttSession,
  SttStartOptions,
} from '../providers/stt/types';
import { isEcho, ECHO_WINDOW_MS } from './echo-filter';
import { AudioHoldBuffer, HOLD_LIMIT_MS } from './hold-buffer';
import { toSummary } from './meeting-setup';
import { TranslationAligner } from './translation-aligner';

/** FR-TRN-013: ngưỡng độ tin cậy, dưới mức này câu được đánh "có thể chưa chính xác". Chỉnh sau khi dùng thật. */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;
/** Giới hạn số thuật ngữ gửi kèm phiên nhận dạng. */
const MAX_PHRASES = 500;
/** FR-AUD-005: ngưỡng im lặng (tham số). */
export const SILENCE_MS = 30_000;
/** Mức âm (0..1, thang -60..0 dBFS) từ đây trở lên coi là có tiếng (~ -51 dBFS). */
const SOUND_LEVEL = 0.15;
/** Thời gian chờ giữa các lần thử kết nối lại. */
export const RETRY_DELAYS_MS = [2000, 5000, 10_000, 20_000, 30_000];
/** Dịch bù gửi âm thanh nhanh gấp N lần thời gian thực (Soniox nhận "real time or faster"). */
const CATCH_UP_SPEED = 4;
const FRAME_MS = 100;
/** Lỗi tạm thời: chuyển sang giữ tạm âm thanh và thử lại; còn lại (key, hạn mức) thì Gián đoạn. */
const TRANSIENT: readonly SttErrorCode[] = ['network', 'unknown'];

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
  /** C09: hẹn giờ thử kết nối lại (test thay bằng đồng hồ giả). */
  setTimer?(fn: () => void, ms: number): unknown;
  clearTimer?(handle: unknown): void;
  /** C09: chờ giữa các nhịp gửi âm thanh dịch bù. */
  sleep?(ms: number): Promise<void>;
  holdLimitMs?: number;
  silenceMs?: number;
}

interface Channel {
  meetingId: string;
  kind: AudioSourceKind;
  stt: SttSession;
  aligner: TranslationAligner;
  /** Mốc thời gian họp (ms) lúc mở phiên; thời gian Soniox tính từ đầu phiên. */
  offsetMs: number;
  /** Câu ngôn ngữ đích: Soniox vẫn dịch (two_way) nhưng bản dịch bị bỏ. */
  discard: Set<number>;
  partialText: string;
  unsubs: (() => void)[];
  /** Phiên dịch bù: không phát câu tạm / bản dịch tạm. */
  quiet: boolean;
  /** Dịch bù gửi lại sau lỗi: bỏ các câu bắt đầu trước mốc này (đã chèn ở lần trước). */
  skipBeforeMs: number;
  onInserted?(tEndMs: number): void;
}

/** Âm thanh giữ tạm trong một lần mất kết nối. */
interface Hold {
  meetingId: string;
  /** Mốc thời gian họp khi bắt đầu giữ. */
  startMs: number;
  buffers: Map<AudioSourceKind, AudioHoldBuffer>;
  /** Đã đầy: từ mốc này là khoảng trống (FR-TRN-017). */
  gapFromMs: number | null;
  closedAtMs: number;
  /** Tiến độ dịch bù theo nguồn (để gửi lại không chèn trùng). */
  doneUntilMs: Map<AudioSourceKind, number>;
  doneKinds: Set<AudioSourceKind>;
  reportedMs: number;
}

interface Live {
  meeting: Meeting;
  channels: Map<AudioSourceKind, Channel>;
  audioUnsubs: (() => void)[];
  /** Thời gian họp đã tích lũy (không tính lúc tạm dừng) và thời điểm bắt đầu đoạn đang chạy. */
  elapsedMs: number;
  runningSince: number | null;
  /** Đang mất kết nối: âm thanh đang được giữ tạm. */
  hold: Hold | null;
  lastSoundAt: number;
  silenceWarned: boolean;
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
    textEdited: s.textEdited !== null,
    translationEdited: s.translationEdited !== null,
  };
}

export class MeetingSessionManager {
  private live: Live | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  /** Phần âm thanh đã giữ, chờ dịch bù (theo cuộc họp, theo thứ tự). */
  private readonly pending = new Map<string, Hold[]>();
  private readonly draining = new Set<string>();
  private readonly retries = new Map<string, unknown>();
  private readonly attempts = new Map<string, number>();
  /** Lần kết nối gần nhất thất bại (để không báo "đã có mạng" khi chỉ là đang chờ dịch bù). */
  private readonly unreachable = new Set<string>();
  private readonly waiters = new Map<string, (() => void)[]>();
  /** Câu micro đã xóa vì trùng: bản dịch tới sau bị bỏ. */
  private readonly removed = new Set<number>();
  private nextDiscardKey = -1;
  private readonly holdLimitMs: number;
  private readonly silenceMs: number;

  constructor(private readonly deps: MeetingSessionDeps) {
    this.holdLimitMs = deps.holdLimitMs ?? HOLD_LIMIT_MS;
    this.silenceMs = deps.silenceMs ?? SILENCE_MS;
  }

  /** FR-TRN-016: xong khi không còn âm thanh tạm chờ dịch bù cho cuộc họp này (memo chờ hàm này). */
  whenCaughtUp(meetingId: string): Promise<void> {
    if (this.idle(meetingId)) return Promise.resolve();
    return new Promise((resolve) => {
      const list = this.waiters.get(meetingId) ?? [];
      list.push(resolve);
      this.waiters.set(meetingId, list);
    });
  }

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
        hold: null,
        lastSoundAt: this.deps.now(),
        silenceWarned: false,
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
      this.emitConnection(id);
      if (!wasEnded) this.deps.onEnded?.(id);
      this.deps.emit({ type: 'state', meeting: toSummary(ended), clock: { elapsedMs: 0, running: false } });
      return toSummary(ended);
    });
  }

  /** FR-GLO-008: gọi sau khi từ điển của cuộc họp đang mở bị sửa (màn từ điển ở C10). */
  refreshGlossary(): Promise<void> {
    return this.serial(async () => {
      const live = this.live;
      if (!live || live.meeting.status !== 'active' || live.hold) return; // đang mất mạng: lần nối lại dùng từ mới
      const mode = live.meeting.audioMode;
      await this.closeChannels();
      const ok = await this.openChannels(kindsForMode(mode));
      if (!ok) this.beginHold('network');
    });
  }

  listSegments(id: unknown): LiveSegment[] {
    if (!this.deps.repos || typeof id !== 'string') return [];
    return this.deps.repos.segments.listByMeeting(id).map(toLiveSegment);
  }

  /** C13: cuộc họp sắp bị xóa: đóng phiên nếu đang mở, xóa âm thanh tạm (NFR-SEC-005). */
  forget(meetingId: string): Promise<void> {
    return this.serial(async () => {
      if (this.live?.meeting.id === meetingId) {
        if (this.live.hold) this.wipeHold(this.live.hold);
        this.live.hold = null;
        await this.stopPipeline();
        this.live = null;
      }
      for (const h of this.pending.get(meetingId) ?? []) this.wipeHold(h);
      this.pending.delete(meetingId);
      const timer = this.retries.get(meetingId);
      if (timer !== undefined) this.clearTimer(timer);
      this.retries.delete(meetingId);
      this.notifyIfIdle(meetingId);
    });
  }

  /** Đóng app: dừng thu âm, chốt câu còn chờ; trạng thái giữ nguyên để mở lại được (FR-MEET-016). */
  shutdown(): Promise<void> {
    return this.serial(async () => {
      // Âm thanh tạm chỉ nằm trong RAM: thoát app thì xóa (NFR-SEC-005), phần chưa dịch bù bị mất.
      if (this.live?.hold) this.wipeHold(this.live.hold);
      if (this.live) this.live.hold = null;
      for (const list of this.pending.values()) for (const h of list) this.wipeHold(h);
      this.pending.clear();
      for (const h of this.retries.values()) this.clearTimer(h);
      this.retries.clear();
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
    live.lastSoundAt = this.deps.now();
    live.silenceWarned = false;
    const online = await this.openChannels(kinds);
    live.audioUnsubs.push(
      this.deps.audio.on('frame', ({ kind, pcm }) => this.onFrame(kind, pcm)),
      this.deps.audio.on('device-lost', () => void this.serial(() => this.interrupt('device-lost'))),
    );
    const capture = await this.deps.audio.start({ mode: live.meeting.audioMode });
    if (!capture.ok) {
      await this.stopPipeline();
      live.meeting = this.deps.repos?.meetings.setStatus(live.meeting.id, 'interrupted') ?? live.meeting;
      return this.result(capture);
    }
    // FR-TRN-014: không kết nối được thì vẫn họp, giữ tạm âm thanh và thử lại.
    if (!online) this.beginHold('network');
    else void this.drain(live.meeting.id); // phần giữ từ lần mất mạng trước (nếu có)
    return this.result(capture);
  }

  private onFrame(kind: AudioSourceKind, pcm: Int16Array): void {
    const live = this.live;
    if (!live || live.meeting.status !== 'active') return;
    this.trackSilence(live, pcm);
    const ch = live.channels.get(kind);
    if (ch) {
      try {
        ch.stt.write(pcm);
      } catch {
        // phiên đang đóng: bỏ khung này
      }
      return;
    }
    if (live.hold) this.holdFrame(live.hold, kind, pcm);
  }

  /** FR-AUD-005. */
  private trackSilence(live: Live, pcm: Int16Array): void {
    const now = this.deps.now();
    if (levelFromInt16(pcm) >= SOUND_LEVEL) {
      live.lastSoundAt = now;
      if (live.silenceWarned) {
        live.silenceWarned = false;
        this.deps.emit({ type: 'silence', meetingId: live.meeting.id, silent: false });
      }
    } else if (!live.silenceWarned && now - live.lastSoundAt >= this.silenceMs) {
      live.silenceWarned = true;
      this.deps.emit({ type: 'silence', meetingId: live.meeting.id, silent: true });
    }
  }

  // ---- C09: mất kết nối, giữ tạm, dịch bù ----

  /** Bắt đầu giữ tạm âm thanh (nếu chưa) và hẹn thử kết nối lại. */
  private beginHold(code: SttErrorCode): void {
    const live = this.live;
    if (!live || live.meeting.status !== 'active') return;
    if (!live.hold) {
      live.hold = {
        meetingId: live.meeting.id,
        startMs: Math.round(this.elapsed()),
        buffers: new Map(),
        gapFromMs: null,
        closedAtMs: 0,
        doneUntilMs: new Map(),
        doneKinds: new Set(),
        reportedMs: 0,
      };
      this.addEvent('disconnect', { code });
    }
    this.emitConnection(live.meeting.id);
    this.scheduleRetry(live.meeting.id);
  }

  private holdFrame(hold: Hold, kind: AudioSourceKind, pcm: Int16Array): void {
    let buf = hold.buffers.get(kind);
    if (!buf) {
      buf = new AudioHoldBuffer(this.holdLimitMs);
      hold.buffers.set(kind, buf);
    }
    if (!buf.push(pcm)) {
      if (hold.gapFromMs === null) {
        hold.gapFromMs = hold.startMs + this.holdLimitMs;
        this.emitConnection(hold.meetingId);
      }
      return;
    }
    if (buf.durationMs - hold.reportedMs >= 5000) {
      hold.reportedMs = buf.durationMs;
      this.emitConnection(hold.meetingId);
    }
  }

  /** Ngừng giữ (đã có mạng lại, hoặc dừng thu âm): chuyển sang hàng chờ dịch bù. */
  private closeHold(live: Live, reconnected: boolean): void {
    const hold = live.hold;
    if (!hold) return;
    live.hold = null;
    hold.closedAtMs = Math.round(this.elapsed());
    if (reconnected) this.addEvent('reconnect');
    const list = this.pending.get(hold.meetingId) ?? [];
    list.push(hold);
    this.pending.set(hold.meetingId, list);
    void this.drain(hold.meetingId);
  }

  private scheduleRetry(meetingId: string): void {
    if (this.retries.has(meetingId)) return;
    const n = this.attempts.get(meetingId) ?? 0;
    this.attempts.set(meetingId, n + 1);
    const delay = RETRY_DELAYS_MS[Math.min(n, RETRY_DELAYS_MS.length - 1)] ?? 30_000;
    const fn = () => {
      this.retries.delete(meetingId);
      void this.serial(() => this.tryRecover(meetingId));
    };
    const handle = this.deps.setTimer ? this.deps.setTimer(fn, delay) : unrefTimer(fn, delay);
    this.retries.set(meetingId, handle);
  }

  private clearTimer(handle: unknown): void {
    if (this.deps.clearTimer) this.deps.clearTimer(handle);
    else clearTimeout(handle as ReturnType<typeof setTimeout>);
  }

  /** Thử kết nối lại: cuộc họp đang chạy thì mở lại phiên trực tiếp trước, rồi dịch bù. */
  private async tryRecover(meetingId: string): Promise<void> {
    const live = this.liveFor(meetingId);
    if (live?.hold && live.meeting.status === 'active') {
      if (!(await this.openChannels(kindsForMode(live.meeting.audioMode)))) {
        this.scheduleRetry(meetingId);
        return;
      }
      this.closeHold(live, true);
      return;
    }
    await this.drain(meetingId);
  }

  /** Dịch bù lần lượt các phần đã giữ. Chạy nền, không chặn các thao tác khác. */
  private async drain(meetingId: string): Promise<void> {
    if (this.draining.has(meetingId) || !this.pending.get(meetingId)?.length) {
      this.notifyIfIdle(meetingId);
      return;
    }
    this.draining.add(meetingId);
    this.emitConnection(meetingId);
    try {
      const list = this.pending.get(meetingId) ?? [];
      while (list.length > 0) {
        const hold = list[0] as Hold;
        const res = await this.catchUp(hold);
        if (res === 'ok') {
          this.unreachable.delete(meetingId);
          list.shift();
          this.finishHold(hold, hold.gapFromMs);
          continue;
        }
        if (TRANSIENT.includes(res)) {
          this.unreachable.add(meetingId);
          this.scheduleRetry(meetingId);
          return;
        }
        // Key / hạn mức: cuộc họp đã đóng thì bỏ phần còn lại (ghi khoảng trống) để memo không chờ mãi.
        if (this.liveFor(meetingId)) return;
        for (const h of list.splice(0)) this.finishHold(h, Math.max(h.startMs, ...h.doneUntilMs.values()));
      }
      this.pending.delete(meetingId);
      this.attempts.delete(meetingId);
    } finally {
      this.draining.delete(meetingId);
      this.emitConnection(meetingId);
      this.notifyIfIdle(meetingId);
    }
  }

  /** Gửi phần âm thanh đã giữ qua phiên nhận dạng riêng; câu chèn theo mốc thời gian gốc. */
  private async catchUp(hold: Hold): Promise<'ok' | SttErrorCode> {
    const provider = this.deps.createProvider();
    const meeting = this.meetingFor(hold.meetingId);
    if (!provider) return 'auth';
    if (!meeting) return 'ok';
    const speed = CATCH_UP_SPEED;
    const sleep = this.deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    for (const [kind, buf] of hold.buffers) {
      if (hold.doneKinds.has(kind)) continue;
      let stt: SttSession;
      try {
        stt = await provider.start(this.sttOptions(meeting));
      } catch {
        return 'network';
      }
      let failed: SttErrorCode | null = null;
      const ch = this.makeChannel(hold.meetingId, kind, stt, hold.startMs, true);
      ch.skipBeforeMs = hold.doneUntilMs.get(kind) ?? -1;
      ch.onInserted = (tEndMs) => hold.doneUntilMs.set(kind, Math.max(hold.doneUntilMs.get(kind) ?? 0, tEndMs));
      ch.unsubs.push(
        stt.onEvent((e) => this.onSttEvent(ch, e)),
        stt.onError((err) => {
          failed ??= err.code;
        }),
      );
      const frames = buf.frames();
      for (let i = 0; i < frames.length && !failed; i++) {
        try {
          stt.write(frames[i] as Int16Array);
        } catch {
          failed = 'network';
        }
        if ((i + 1) % speed === 0) await sleep(FRAME_MS);
      }
      try {
        await stt.stop();
      } catch {
        failed ??= 'network';
      }
      ch.aligner.flush();
      for (const u of ch.unsubs) u();
      if (failed) return failed;
      hold.doneKinds.add(kind);
    }
    return 'ok';
  }

  /** Dịch bù xong (hoặc bỏ): xóa âm thanh tạm, ghi khoảng trống nếu có (FR-TRN-017). */
  private finishHold(hold: Hold, gapFromMs: number | null): void {
    this.wipeHold(hold);
    if (gapFromMs !== null && hold.closedAtMs > gapFromMs) {
      this.deps.repos?.events.add(hold.meetingId, 'gap', gapFromMs, { fromMs: gapFromMs, toMs: hold.closedAtMs });
    }
  }

  private wipeHold(hold: Hold): void {
    for (const b of hold.buffers.values()) b.wipe();
    hold.buffers.clear();
  }

  private idle(meetingId: string): boolean {
    const live = this.liveFor(meetingId);
    return !live?.hold && !this.pending.get(meetingId)?.length && !this.draining.has(meetingId);
  }

  private notifyIfIdle(meetingId: string): void {
    if (!this.idle(meetingId)) return;
    const list = this.waiters.get(meetingId);
    this.waiters.delete(meetingId);
    for (const w of list ?? []) w();
  }

  private emitConnection(meetingId: string): void {
    const hold = this.liveFor(meetingId)?.hold ?? null;
    const holds = [...(this.pending.get(meetingId) ?? []), ...(hold ? [hold] : [])];
    const held = holds.reduce((sum, h) => sum + Math.max(0, ...[...h.buffers.values()].map((b) => b.durationMs)), 0);
    this.deps.emit({
      type: 'connection',
      meetingId,
      online: hold === null && !(this.unreachable.has(meetingId) && holds.length > 0),
      heldMs: held,
      limitMs: this.holdLimitMs,
      full: hold?.gapFromMs != null,
      gapFromMs: hold?.gapFromMs ?? null,
      catchingUp: this.draining.has(meetingId) || (this.pending.get(meetingId)?.length ?? 0) > 0,
    });
  }

  private meetingFor(meetingId: string): Meeting | null {
    const live = this.liveFor(meetingId);
    return live ? live.meeting : (this.deps.repos?.meetings.get(meetingId) ?? null);
  }

  private sttOptions(meeting: Meeting): SttStartOptions {
    const { sourceLang, targetLang } = meeting;
    return {
      languages: [sourceLang, targetLang],
      phraseList: this.phraseList(meeting.id),
      translation: { type: 'two_way', languageA: sourceLang, languageB: targetLang },
      translationTerms: this.translationTerms(meeting),
    };
  }

  /**
   * C10: thuật ngữ có cách dịch giữa hai ngôn ngữ của cuộc họp, cả hai chiều (Soniox dịch two_way).
   * Trùng thuật ngữ giữa các bộ thì lấy bộ được chọn trước (FR-GLO-007).
   */
  private translationTerms(meeting: Meeting): { source: string; target: string }[] {
    const g = this.deps.repos?.glossaries;
    if (!g) return [];
    const col = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' } as const;
    const out: { source: string; target: string }[] = [];
    const seen = new Set<string>();
    for (const gid of g.listMeetingGlossaryIds(meeting.id)) {
      for (const term of g.listTerms(gid)) {
        const other =
          term.srcLang === meeting.sourceLang
            ? meeting.targetLang
            : term.srcLang === meeting.targetLang
              ? meeting.sourceLang
              : null;
        const target = other ? term[col[other]] : null;
        const key = `${term.srcLang}\u0000${term.src.toLowerCase()}`;
        if (!target || seen.has(key)) continue;
        seen.add(key);
        out.push({ source: term.src, target });
      }
    }
    return out.slice(0, MAX_PHRASES);
  }

  private makeChannel(
    meetingId: string,
    kind: AudioSourceKind,
    stt: SttSession,
    offsetMs: number,
    quiet: boolean,
  ): Channel {
    const ch: Channel = {
      meetingId,
      kind,
      stt,
      offsetMs,
      discard: new Set(),
      partialText: '',
      unsubs: [],
      quiet,
      skipBeforeMs: -1,
      aligner: new TranslationAligner((key, text, final) => this.onAligned(ch, key, text, final)),
    };
    return ch;
  }

  private async openChannels(kinds: AudioSourceKind[]): Promise<boolean> {
    const live = this.live;
    const provider = this.deps.createProvider();
    if (!live || !provider) return false;
    const options = this.sttOptions(live.meeting);
    const offsetMs = Math.round(this.elapsed());
    try {
      for (const kind of kinds) {
        const stt = await provider.start(options);
        const ch = this.makeChannel(live.meeting.id, kind, stt, offsetMs, false);
        ch.unsubs.push(
          stt.onEvent((e) => this.onSttEvent(ch, e)),
          stt.onError((err) => void this.serial(() => this.onChannelError(ch, err.code))),
        );
        live.channels.set(kind, ch);
      }
      this.attempts.delete(live.meeting.id);
      this.unreachable.delete(live.meeting.id);
      return true;
    } catch {
      this.unreachable.add(live.meeting.id);
      await this.closeChannels();
      return false;
    }
  }

  /** Lỗi tạm → giữ tạm âm thanh, thử lại (FR-TRN-014); key / hạn mức → Gián đoạn (FR-CFG-006). */
  private async onChannelError(ch: Channel, code: SttErrorCode): Promise<void> {
    const live = this.live;
    if (!live || live.channels.get(ch.kind) !== ch) return; // phiên đã đóng
    if (!TRANSIENT.includes(code)) {
      await this.interrupt(code);
      return;
    }
    this.unreachable.add(live.meeting.id);
    await this.closeChannels();
    this.beginHold(code);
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
    this.closeHold(live, false); // dừng thu âm khi đang mất mạng: phần đã giữ chờ dịch bù
    if (live.runningSince !== null) {
      live.elapsedMs += this.deps.now() - live.runningSince;
      live.runningSince = null;
    }
  }

  /** Key bị từ chối, hết hạn mức, mất thiết bị: dừng thu âm, chuyển Gián đoạn; phần đã ghi giữ nguyên. */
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
      if (!ch.quiet && ch.aligner.waiting === 0 && ch.partialText && e.pendingText)
        this.emitPartial(ch, ch.partialText, e.pendingText);
      return;
    }
    if (e.type === 'partial') {
      if (ch.quiet) return;
      ch.partialText = e.text;
      this.emitPartial(ch, e.text, '');
      return;
    }
    this.onFinal(ch, e);
  }

  private onFinal(ch: Channel, e: SttSegmentEvent): void {
    const repos = this.deps.repos;
    const meeting = this.meetingFor(ch.meetingId);
    if (ch.partialText) {
      ch.partialText = '';
      this.emitPartial(ch, '', '');
    }
    const text = e.text.trim();
    if (!meeting || !repos || !text) return;
    const role = classifyLang(e.lang, meeting.sourceLang, meeting.targetLang);
    const tStartMs = ch.offsetMs + Math.round(e.tStart * 1000);
    const tEndMs = ch.offsetMs + Math.round(e.tEnd * 1000);
    // Dịch bù gửi lại: câu đã chèn ở lần trước, hoặc câu micro trùng câu âm thanh hệ thống (ADR-002) → bỏ.
    if (tStartMs < ch.skipBeforeMs || this.dropEcho(ch, tStartMs, text)) {
      if (role !== 'other') {
        const key = this.nextDiscardKey--;
        ch.discard.add(key);
        ch.aligner.enqueue(key, text); // giữ nhịp ghép bản dịch
      }
      return;
    }
    const seg = repos.segments.insertFinal({
      meetingId: ch.meetingId,
      tStartMs,
      tEndMs,
      sourceChannel: ch.kind,
      speakerLabel: e.speaker ? `${ch.kind}:${e.speaker}` : null,
      lang: e.lang,
      text,
      confidence: e.confidence,
      lowConfidence: e.confidence !== null && e.confidence < LOW_CONFIDENCE_THRESHOLD,
      translationState: role === 'source' ? 'pending' : 'skipped',
    });
    ch.onInserted?.(tEndMs);
    this.deps.emit({ type: 'segment', meetingId: ch.meetingId, segment: toLiveSegment(seg) });
    // Câu ngôn ngữ khác không có bản dịch từ Soniox nên không vào hàng đợi.
    if (role === 'other') return;
    if (role === 'target') ch.discard.add(seg.id);
    ch.aligner.enqueue(seg.id, text);
  }

  /**
   * ADR-002: câu micro gần giống câu âm thanh hệ thống trong ±2 giây là tiếng loa lọt vào micro.
   * Câu micro tới sau → bỏ (trả true). Câu âm thanh hệ thống tới sau → xóa câu micro đã ghi.
   */
  private dropEcho(ch: Channel, tStartMs: number, text: string): boolean {
    const repos = this.deps.repos;
    if (!repos) return false;
    const near = repos.segments
      .listNear(ch.meetingId, tStartMs - ECHO_WINDOW_MS, tStartMs + ECHO_WINDOW_MS)
      .filter((s) => s.sourceChannel !== ch.kind && isEcho({ tStartMs, text }, { tStartMs: s.tStartMs, text: s.text }));
    if (near.length === 0) return false;
    if (ch.kind === 'mic') return true;
    for (const s of near) {
      repos.segments.delete(s.id);
      this.removed.add(s.id);
      this.deps.emit({ type: 'segment-removed', meetingId: ch.meetingId, segmentId: s.id });
    }
    return false;
  }

  private onAligned(ch: Channel, key: number, text: string | null, final: boolean): void {
    if (ch.discard.has(key) || this.removed.has(key)) {
      if (final) {
        ch.discard.delete(key);
        this.removed.delete(key);
      }
      return;
    }
    const repos = this.deps.repos;
    const meetingId = ch.meetingId;
    if (!repos) return;
    if (!final) {
      if (text && !ch.quiet) this.deps.emit({ type: 'translation-draft', meetingId, segmentId: key, text });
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
    if (!ch.quiet) this.deps.emit({ type: 'partial', meetingId: ch.meetingId, channel: ch.kind, text, translation });
  }
}

/** Hẹn giờ không giữ tiến trình sống (thoát app không phải chờ lần thử kết nối lại). */
function unrefTimer(fn: () => void, ms: number): unknown {
  const t = setTimeout(fn, ms);
  t.unref?.();
  return t;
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
