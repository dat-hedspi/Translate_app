/**
 * C14: xuất cuộc họp ra Word (FR-EXP-001..007).
 * - Chỉ xuất cuộc họp Đã kết thúc (FR-EXP-007); chọn memo mà chưa có memo → báo để tạo trước (FR-EXP-005).
 * - Tên file mặc định: tên cuộc họp + ngày (FR-EXP-002). Ghi lỗi → báo, renderer cho chọn nơi khác (FR-EXP-006).
 * Không ghi đường dẫn hay nội dung cuộc họp vào log.
 */
import { basename } from 'node:path';
import { z } from 'zod';
import type { ExportResult } from '@shared/export';
import vi from '../../renderer/i18n/vi.json';
import type { Repositories } from '../storage';
import type { MemoService } from '../meeting/memo-service';
import { buildDocx } from './docx-builder';

const optionsSchema = z.object({ memo: z.boolean(), transcript: z.boolean() });
const meetingId = z.string().min(1).max(64);

export interface ExportDeps {
  repos: Repositories | null;
  memo: Pick<MemoService, 'get'> | null;
  durationMs(meetingId: string): number;
  /** Hộp chọn nơi lưu; null = người dùng hủy. */
  chooseFile(defaultName: string): Promise<string | null>;
  writeFile(path: string, data: Buffer): Promise<void>;
}

/** Bỏ ký tự không hợp lệ trong tên file trên Windows / macOS / Linux. */
export function safeFileName(name: string): string {
  const cleaned = name
    // Ký tự cấm trong tên file Windows + ký tự điều khiển (mã < 32).
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/./g, (c) => (c.charCodeAt(0) < 32 ? ' ' : c))
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 120);
  return cleaned || 'cuoc-hop';
}

export function defaultFileName(name: string, startedAt: number): string {
  const d = new Date(startedAt);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${safeFileName(name)} ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.docx`;
}

export class ExportService {
  constructor(private readonly deps: ExportDeps) {}

  async exportDocx(id: unknown, options: unknown): Promise<ExportResult> {
    const repos = this.deps.repos;
    const mid = meetingId.safeParse(id);
    const opts = optionsSchema.safeParse(options);
    const meeting = repos && mid.success ? repos.meetings.get(mid.data) : null;
    if (!repos || !meeting || !opts.success) return { ok: false, reason: 'not-found' };
    if (meeting.status !== 'ended') return { ok: false, reason: 'not-ended' };
    if (!opts.data.memo && !opts.data.transcript) return { ok: false, reason: 'nothing' };
    const memoMarkdown = opts.data.memo ? (this.deps.memo?.get(meeting.id)?.markdown ?? null) : null;
    if (opts.data.memo && memoMarkdown === null) return { ok: false, reason: 'no-memo' };

    const path = await this.deps.chooseFile(defaultFileName(meeting.name, meeting.startedAt ?? meeting.createdAt));
    if (!path) return { ok: false, reason: 'canceled' };
    const data = await buildDocx({
      meeting,
      durationMs: this.deps.durationMs(meeting.id),
      segments: repos.segments.listByMeeting(meeting.id),
      speakers: repos.speakers.list(meeting.id),
      notes: repos.notes.list(meeting.id),
      memoMarkdown,
      transcript: opts.data.transcript,
    });
    try {
      await this.deps.writeFile(path.toLowerCase().endsWith('.docx') ? path : `${path}.docx`, data);
    } catch {
      return { ok: false, reason: 'write-failed' };
    }
    return { ok: true, fileName: basename(path) };
  }
}

export const SAVE_DIALOG_TEXT = { title: vi.export.doc.saveTitle, filter: vi.export.doc.filter };
