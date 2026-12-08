/**
 * M-VERIFY (C19): Claude Code kiểm tra bản dịch theo ngữ cảnh và sửa ngay trong ô dịch.
 * - FR-TRN-019: gom câu đã dịch chưa kiểm tra, gửi khi đủ 8 câu hoặc sau 20 giây (tham số).
 * - FR-TRN-007: kèm chủ đề, từ điển, 15 câu trước làm ngữ cảnh.
 * - FR-TRN-018, 020: "ok" → Đã kiểm tra; "fixed" → thay bản dịch, giữ bản máy ở `translationMt`, UI làm nổi bật.
 * - FR-TRN-021: lỗi thì giữ "chưa kiểm tra", báo một lần; chưa cài / chưa đăng nhập / hết hạn mức thì ngừng gửi
 *   cho tới hết cuộc họp. Sai định dạng gửi lại 1 lần (ADR-004).
 * - FR-TRN-022: kết thúc họp thì kiểm tra bù mọi câu còn lại; không bao giờ ghi đè bản người dùng sửa tay.
 * - FR-TRN-011 (C09): câu "Chưa dịch" gửi kèm với bản dịch rỗng, Claude Code dịch lại.
 * Không ghi nội dung câu vào log.
 */
import type { RetranslateResult } from '@shared/history';
import type { MeetingLiveEvent, VerifyErrorCode } from '@shared/meeting-live';
import type { ClaudeCodeRunner } from '../claude/claude-code-runner';
import verifyPrompt from '../prompts/verify.md?raw';
import type { Repositories } from '../storage';
import type { Segment, Term } from '../storage/types';
import { toLiveSegment } from './meeting-session';
import { verifyResultSchema, type VerifyResult } from './verify-schema';

export const VERIFY_BATCH_SIZE = 8;
export const VERIFY_INTERVAL_MS = 20_000;
export const VERIFY_CONTEXT_SIZE = 15;

export { verifyResultSchema, type VerifyResult } from './verify-schema';

/** Lỗi khiến mọi lô sau cũng sẽ hỏng: ngừng gửi trong lúc họp. */
const FATAL: readonly VerifyErrorCode[] = ['not-installed', 'not-logged-in', 'quota'];

export interface VerifyDeps {
  repos: Repositories;
  runner: ClaudeCodeRunner;
  emit(e: MeetingLiveEvent): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  batchSize?: number;
  intervalMs?: number;
}

interface MeetingState {
  timer: unknown;
  running: Promise<void> | null;
  /** Câu không có kết quả trong lô (Claude bỏ sót / lỗi tạm): không gửi lại trong lúc họp, kiểm tra bù cuối họp. */
  skipped: Set<number>;
  disabled: boolean;
  reported: boolean;
}

const LANG_KEY = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' } as const;

export class VerifyQueue {
  private readonly states = new Map<string, MeetingState>();
  private readonly batchSize: number;
  private readonly intervalMs: number;

  constructor(private readonly deps: VerifyDeps) {
    this.batchSize = deps.batchSize ?? VERIFY_BATCH_SIZE;
    this.intervalMs = deps.intervalMs ?? VERIFY_INTERVAL_MS;
  }

  /** Gọi khi một câu vừa có bản dịch máy. */
  notify(meetingId: string): void {
    const st = this.state(meetingId);
    if (st.disabled || st.running) return;
    const pending = this.eligible(meetingId, st).length;
    if (pending >= this.batchSize) this.kick(meetingId);
    else if (pending > 0 && st.timer === null) {
      st.timer = this.deps.setTimer(() => {
        st.timer = null;
        this.kick(meetingId);
      }, this.intervalMs);
    }
  }

  /**
   * FR-TRN-022: kiểm tra bù toàn bộ câu chưa kiểm tra (kể cả câu từng lỗi). Memo (C12) chờ hàm này xong.
   * Lỗi thì dừng, câu còn lại giữ "chưa kiểm tra".
   */
  async finish(meetingId: string): Promise<void> {
    const st = this.state(meetingId);
    if (st.timer !== null) {
      this.deps.clearTimer(st.timer);
      st.timer = null;
    }
    await st.running;
    const done = new Set<number>();
    for (;;) {
      const items = this.deps.repos.segments
        .listUnverified(meetingId)
        .filter((s) => s.translationEdited === null && !done.has(s.id))
        .slice(0, this.batchSize);
      if (items.length === 0) break;
      for (const s of items) done.add(s.id);
      const code = await this.runBatch(meetingId, items);
      if (code !== null) {
        this.report(meetingId, st, code);
        break;
      }
    }
    this.states.delete(meetingId);
  }

  /** FR-HIS-005: dịch lại một câu (sau khi sửa lời gốc) bằng Claude Code, kèm ngữ cảnh và từ điển. */
  async retranslate(segmentId: number): Promise<RetranslateResult> {
    const segments = this.deps.repos.segments;
    const seg = segments.get(segmentId);
    if (!seg || seg.translationState === 'skipped') return { ok: false, code: 'not-found' };
    const prompt = this.buildPrompt(seg.meetingId, [{ ...seg, translationState: 'failed' }]);
    if (!prompt) return { ok: false, code: 'not-found' };
    let res = await this.deps.runner.run({ system: verifyPrompt, prompt, schema: verifyResultSchema });
    if (!res.ok && res.code === 'bad-output') {
      res = await this.deps.runner.run({ system: verifyPrompt, prompt, schema: verifyResultSchema });
    }
    if (!res.ok) return { ok: false, code: res.code };
    const text = res.data.results.find((r) => r.id === segmentId)?.translation.trim();
    if (!text) return { ok: false, code: 'bad-output' };
    const segment = toLiveSegment(segments.setRetranslated(segmentId, text));
    this.deps.emit({ type: 'segment', meetingId: seg.meetingId, segment, fixedNow: true });
    return { ok: true, segment };
  }

  private state(meetingId: string): MeetingState {
    let st = this.states.get(meetingId);
    if (!st) {
      st = { timer: null, running: null, skipped: new Set(), disabled: false, reported: false };
      this.states.set(meetingId, st);
    }
    return st;
  }

  private eligible(meetingId: string, st: MeetingState): Segment[] {
    return this.deps.repos.segments
      .listUnverified(meetingId)
      .filter((s) => s.translationEdited === null && !st.skipped.has(s.id));
  }

  private kick(meetingId: string): void {
    const st = this.state(meetingId);
    if (st.running || st.disabled) return;
    if (st.timer !== null) {
      this.deps.clearTimer(st.timer);
      st.timer = null;
    }
    st.running = (async () => {
      for (;;) {
        const items = this.eligible(meetingId, st).slice(0, this.batchSize);
        if (items.length === 0) return;
        const code = await this.runBatch(meetingId, items);
        if (code !== null) {
          for (const s of items) st.skipped.add(s.id);
          if (FATAL.includes(code)) st.disabled = true;
          this.report(meetingId, st, code);
          return;
        }
        if (this.eligible(meetingId, st).length < this.batchSize) return;
      }
    })().finally(() => {
      st.running = null;
      if (!st.disabled) this.notify(meetingId); // phần còn lại chờ đủ lô hoặc hẹn giờ
    });
  }

  private report(meetingId: string, st: MeetingState, code: VerifyErrorCode): void {
    if (st.reported) return;
    st.reported = true;
    this.deps.emit({ type: 'verify-error', meetingId, code });
  }

  /** Trả null khi xong, hoặc mã lỗi. */
  private async runBatch(meetingId: string, items: Segment[]): Promise<VerifyErrorCode | null> {
    const prompt = this.buildPrompt(meetingId, items);
    if (!prompt) return null;
    let res = await this.deps.runner.run({ system: verifyPrompt, prompt, schema: verifyResultSchema });
    if (!res.ok && res.code === 'bad-output') {
      res = await this.deps.runner.run({ system: verifyPrompt, prompt, schema: verifyResultSchema });
    }
    if (!res.ok) return res.code;
    const st = this.state(meetingId);
    const byId = new Map(res.data.results.map((r) => [r.id, r]));
    for (const item of items) {
      const r = byId.get(item.id);
      if (!r) {
        st.skipped.add(item.id);
        continue;
      }
      this.apply(meetingId, item, r);
    }
    return null;
  }

  private apply(meetingId: string, item: Segment, r: VerifyResult['results'][number]): void {
    const segments = this.deps.repos.segments;
    const current = segments.get(item.id);
    if (!current || current.verifyStatus !== 'unchecked') return;
    const fixed = r.translation.trim();
    if (current.translationState === 'failed') {
      // FR-TRN-011 (C09): câu "Chưa dịch" được Claude Code dịch lại.
      if (!fixed || current.translationEdited !== null) return;
      segments.setMachineTranslation(item.id, 'done', fixed);
      const { segment } = segments.applyVerification(item.id, 'checked');
      this.deps.emit({ type: 'segment', meetingId, segment: toLiveSegment(segment), fixedNow: true });
      return;
    }
    const changed = r.status === 'fixed' && fixed !== '' && fixed !== (current.translation ?? '').trim();
    const { segment, replaced } = changed
      ? segments.applyVerification(item.id, 'fixed', fixed)
      : segments.applyVerification(item.id, 'checked');
    this.deps.emit({ type: 'segment', meetingId, segment: toLiveSegment(segment), fixedNow: replaced });
  }

  private buildPrompt(meetingId: string, items: Segment[]): string | null {
    const repos = this.deps.repos;
    const meeting = repos.meetings.get(meetingId);
    const first = items[0];
    if (!meeting || !first) return null;
    const all = repos.segments.listByMeeting(meetingId);
    const firstIdx = all.findIndex((s) => s.id === first.id);
    const context = all
      .slice(Math.max(0, firstIdx - VERIFY_CONTEXT_SIZE), Math.max(0, firstIdx))
      .map((s) => ({ src: s.textEdited ?? s.text, translation: s.translationEdited ?? s.translation }));
    const targetKey = LANG_KEY[meeting.targetLang];
    const glossary: { src: string; target: string }[] = [];
    const seen = new Set<string>();
    for (const gid of repos.glossaries.listMeetingGlossaryIds(meetingId)) {
      for (const term of repos.glossaries.listTerms(gid)) {
        const target = (term as Term)[targetKey];
        const key = term.src.toLowerCase();
        if (target && !seen.has(key)) {
          seen.add(key); // bộ chọn trước được ưu tiên (FR-GLO-007)
          glossary.push({ src: term.src, target });
        }
      }
    }
    return JSON.stringify({
      meeting: { topic: meeting.topic ?? '', source_lang: meeting.sourceLang, target_lang: meeting.targetLang },
      glossary,
      context,
      items: items.map((s) => ({
        id: s.id,
        src: s.textEdited ?? s.text,
        translation: s.translationState === 'failed' ? '' : (s.translation ?? ''),
      })),
    });
  }
}
