/**
 * M-MEMO (C12): tạo, sửa, dán memo cuộc họp qua Claude Code (`ClaudeCodeRunner`, ADR-004).
 * - FR-MEMO-001, FR-TRN-022: kết thúc họp → chờ kiểm tra bù xong → tự tạo memo tiếng Việt.
 * - FR-MEMO-009: lưu bản người dùng sửa. FR-MEMO-010: tạo lại khi đã có memo phải có `force` (UI hỏi xác nhận).
 * - FR-MEMO-011: lỗi thì báo, giữ memo cũ, cho thử lại. FR-MEMO-012: tạo cho cuộc họp đã kết thúc chưa có memo.
 * - FR-MEMO-013: sao chép prompt + bản ghi (ghi clipboard ở main), dán kết quả JSON hoặc markdown.
 * Không ghi nội dung cuộc họp vào log.
 */
import { z } from 'zod';
import type { GenerateMemoResult, MemoView, PasteMemoResult } from '@shared/memo';
import type { VerifyErrorCode } from '@shared/meeting-live';
import type { ClaudeCodeRunner } from '../claude/claude-code-runner';
import memoPrompt from '../prompts/memo.md?raw';
import type { Repositories } from '../storage';
import type { Meeting } from '../storage/types';
import { toSummary } from './meeting-setup';
import {
  buildTranscript,
  memoContentSchema,
  parsePasted,
  renderHeader,
  renderMemo,
  storedMemoSchema,
  type StoredMemo,
} from './memo-format';

/** NFR-PERF-003: họp 4 giờ ≤ 3 phút; chừa thêm cho máy chậm. */
export const MEMO_TIMEOUT_MS = 300_000;
const MAX_MARKDOWN = 200_000;

const meetingId = z.string().min(1).max(64);

export interface MemoDeps {
  repos: Repositories | null;
  runner: ClaudeCodeRunner;
  emit(view: MemoView): void;
  /** Thời lượng họp không tính lúc tạm dừng. */
  durationMs(meetingId: string): number;
  /** FR-TRN-022: kiểm tra bù xong mới tạo memo. */
  beforeGenerate(meetingId: string): Promise<void>;
  writeClipboard(text: string): void;
  timeoutMs?: number;
}

export class MemoService {
  private readonly running = new Map<string, Promise<void>>();
  private readonly errors = new Map<string, VerifyErrorCode>();

  constructor(private readonly deps: MemoDeps) {}

  get(id: unknown): MemoView | null {
    const m = this.meeting(id);
    return m ? this.view(m) : null;
  }

  /** FR-MEMO-010, 012, 011 (thử lại). Chạy nền; kết quả báo qua `emit`. */
  generate(id: unknown, opts: unknown): GenerateMemoResult | null {
    const m = this.meeting(id);
    if (!m) return null;
    if (m.status !== 'ended') return { ok: false, reason: 'not-ended' };
    const force = typeof opts === 'object' && opts !== null && (opts as { force?: unknown }).force === true;
    if (!this.running.has(m.id) && this.deps.repos?.memos.get(m.id) && !force) {
      return { ok: false, reason: 'needs-confirm' };
    }
    this.start(m.id, false);
    return { ok: true, memo: this.view(m) };
  }

  /** Gọi khi cuộc họp vừa chuyển sang Đã kết thúc (FR-MEMO-001). Đã có memo thì không tạo lại. */
  onMeetingEnded(id: string): Promise<void> {
    return this.start(id, true);
  }

  /** Chờ việc tạo memo đang chạy (dùng khi thoát app và trong test). */
  async idle(id: string): Promise<void> {
    await this.running.get(id);
  }

  /** FR-MEMO-013: chép chỉ dẫn + bản ghi vào clipboard. */
  copyPrompt(id: unknown): boolean {
    const m = this.meeting(id);
    if (!m) return false;
    this.deps.writeClipboard(`${memoPrompt.trim()}\n\n${this.transcript(m)}`);
    return true;
  }

  /** FR-MEMO-013: dán kết quả từ ứng dụng Claude khác làm memo. */
  paste(id: unknown, text: unknown): PasteMemoResult | null {
    const m = this.meeting(id);
    if (!m || !this.deps.repos) return null;
    if (typeof text !== 'string' || text.length > MAX_MARKDOWN) return { ok: false, reason: 'invalid' };
    const parsed = parsePasted(text);
    if (!parsed) return { ok: false, reason: 'empty' };
    const stored: StoredMemo =
      'content' in parsed
        ? { version: 1, content: parsed.content }
        : { version: 1, markdown: `${this.header(m)}\n\n${parsed.markdown}` };
    this.deps.repos.memos.saveGenerated(m.id, JSON.stringify(stored));
    this.errors.delete(m.id);
    const view = this.view(m);
    this.deps.emit(view);
    return { ok: true, memo: view };
  }

  /** FR-MEMO-009. */
  save(id: unknown, markdown: unknown): MemoView | null {
    const m = this.meeting(id);
    const repos = this.deps.repos;
    if (!m || !repos || typeof markdown !== 'string' || markdown.length > MAX_MARKDOWN) return null;
    if (!repos.memos.get(m.id)) return null;
    repos.memos.saveEdited(m.id, JSON.stringify({ version: 1, markdown } satisfies StoredMemo));
    const view = this.view(m);
    this.deps.emit(view);
    return view;
  }

  private start(id: string, onlyIfMissing: boolean): Promise<void> {
    const existing = this.running.get(id);
    if (existing) return existing;
    const job = (async () => {
      await this.deps.beforeGenerate(id).catch(() => undefined);
      const repos = this.deps.repos;
      const m = repos?.meetings.get(id);
      if (!repos || !m || (onlyIfMissing && repos.memos.get(id))) return;
      const req = {
        system: memoPrompt,
        prompt: this.transcript(m),
        schema: memoContentSchema,
        timeoutMs: this.deps.timeoutMs ?? MEMO_TIMEOUT_MS,
      };
      let res = await this.deps.runner.run(req);
      if (!res.ok && res.code === 'bad-output') res = await this.deps.runner.run(req);
      if (res.ok) {
        repos.memos.saveGenerated(id, JSON.stringify({ version: 1, content: res.data } satisfies StoredMemo));
        this.errors.delete(id);
      } else {
        this.errors.set(id, res.code);
      }
    })().finally(() => {
      this.running.delete(id);
      const m = this.deps.repos?.meetings.get(id);
      if (m) this.deps.emit(this.view(m));
    });
    this.running.set(id, job);
    const m = this.deps.repos?.meetings.get(id);
    if (m) this.deps.emit(this.view(m));
    return job;
  }

  private view(m: Meeting): MemoView {
    const memo = this.deps.repos?.memos.get(m.id) ?? null;
    const markdown = memo ? this.render(m, memo.editedJson ?? memo.contentJson) : null;
    const error = this.errors.get(m.id) ?? null;
    return {
      meetingId: m.id,
      meeting: toSummary(m),
      status: this.running.has(m.id) ? 'generating' : error ? 'failed' : markdown !== null ? 'ready' : 'none',
      markdown,
      edited: memo?.editedJson != null,
      error,
      updatedAt: memo?.updatedAt ?? null,
    };
  }

  private render(m: Meeting, json: string): string | null {
    let stored: StoredMemo;
    try {
      const parsed = storedMemoSchema.safeParse(JSON.parse(json));
      if (!parsed.success) return null;
      stored = parsed.data;
    } catch {
      return null;
    }
    return 'markdown' in stored ? stored.markdown : renderMemo(this.header(m), stored.content);
  }

  private header(m: Meeting): string {
    return renderHeader(m, this.deps.durationMs(m.id));
  }

  private transcript(m: Meeting): string {
    const repos = this.deps.repos;
    if (!repos) return '';
    return buildTranscript({
      meeting: m,
      segments: repos.segments.listByMeeting(m.id),
      speakers: repos.speakers.list(m.id),
      notes: repos.notes.list(m.id),
    });
  }

  private meeting(id: unknown): Meeting | null {
    const parsed = meetingId.safeParse(id);
    return parsed.success ? (this.deps.repos?.meetings.get(parsed.data) ?? null) : null;
  }
}
