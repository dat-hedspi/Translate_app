/**
 * C13: lịch sử và sửa bản ghi (FR-HIS-001..012).
 * - Danh sách mới nhất trước; lọc theo tên, khách hàng (không phân biệt dấu / hoa thường), khoảng ngày, từ khóa (FTS5).
 * - Sửa thông tin cuộc họp, lời gốc, bản dịch; câu sửa tay được đánh dấu "đã sửa" (cờ `textEdited` / `translationEdited`).
 * - Xóa nhiều cuộc họp; không xóa cuộc họp Đang họp / Tạm dừng (CSDL chặn cả lô).
 * Không ghi nội dung cuộc họp vào log.
 */
import { z } from 'zod';
import type { DeleteMeetingsResult, HistoryItem, MeetingDetail, UpdateInfoResult } from '@shared/history';
import type { LiveSegment } from '@shared/meeting-live';
import type { Repositories } from '../storage';
import { isStorageError } from '../storage';
import type { Meeting } from '../storage/types';
import { toSummary } from './meeting-setup';
import { toLiveSegment } from './meeting-session';

const MAX_TEXT = 500;
const MAX_NAME = 200;
const MAX_SEGMENT = 5000;

const filterSchema = z.object({
  name: z.string().max(MAX_NAME).optional(),
  customer: z.string().max(MAX_TEXT).optional(),
  fromMs: z.number().finite().nullable().optional(),
  toMs: z.number().finite().nullable().optional(),
  keyword: z.string().max(MAX_TEXT).optional(),
});
const infoSchema = z.object({
  name: z.string().max(MAX_NAME),
  customer: z.string().max(MAX_TEXT),
  participants: z.string().max(MAX_TEXT),
  topic: z.string().max(MAX_TEXT),
});
const meetingId = z.string().min(1).max(64);
const segmentId = z.number().int().positive();

/** Bỏ dấu, chữ thường, đ → d: "Công ty ABC" khớp "cong ty abc". */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

export interface HistoryDeps {
  repos: Repositories | null;
  /** Thời lượng họp không tính lúc tạm dừng. */
  durationMs(meetingId: string): number;
  /** Cuộc họp bị xóa: bỏ phiên đang mở / âm thanh tạm (NFR-SEC-005). */
  forget(meetingId: string): Promise<void>;
}

export class HistoryService {
  constructor(private readonly deps: HistoryDeps) {}

  /** FR-HIS-001..003. */
  list(input: unknown): HistoryItem[] {
    const repos = this.deps.repos;
    const parsed = filterSchema.safeParse(input ?? {});
    if (!repos || !parsed.success) return [];
    const f = parsed.data;
    const name = fold(f.name ?? '');
    const customer = fold(f.customer ?? '');
    const keyword = (f.keyword ?? '').trim();
    const ids = keyword ? repos.search.meetingIdsByKeyword(keyword) : null;
    return repos.meetings
      .list()
      .filter((m) => {
        const at = m.startedAt ?? m.createdAt;
        if (name && !fold(m.name).includes(name)) return false;
        if (customer && !fold(m.customer ?? '').includes(customer)) return false;
        if (f.fromMs != null && at < f.fromMs) return false;
        if (f.toMs != null && at > f.toMs) return false;
        return !ids || ids.has(m.id);
      })
      .map((m) => this.item(m));
  }

  /** FR-HIS-004. */
  get(id: unknown): MeetingDetail | null {
    const parsed = meetingId.safeParse(id);
    const m = parsed.success ? this.deps.repos?.meetings.get(parsed.data) : null;
    return m ? this.detail(m) : null;
  }

  /** FR-HIS-008. */
  updateInfo(id: unknown, input: unknown): UpdateInfoResult {
    const repos = this.deps.repos;
    const mid = meetingId.safeParse(id);
    const info = infoSchema.safeParse(input);
    if (!repos || !mid.success || !info.success || !repos.meetings.get(mid.data))
      return { ok: false, reason: 'invalid' };
    const name = info.data.name.trim();
    if (!name) return { ok: false, reason: 'empty-name' };
    const opt = (s: string) => (s.trim() ? s.trim() : null);
    const m = repos.meetings.updateInfo(mid.data, {
      name,
      customer: opt(info.data.customer),
      participants: opt(info.data.participants),
      topic: opt(info.data.topic),
    });
    return { ok: true, meeting: this.detail(m) };
  }

  /** FR-HIS-010, 012. */
  async delete(input: unknown): Promise<DeleteMeetingsResult> {
    const repos = this.deps.repos;
    const ids = z.array(meetingId).min(1).max(1000).safeParse(input);
    if (!repos || !ids.success) return { ok: false, reason: 'invalid' };
    const unique = [...new Set(ids.data)];
    if (unique.some((id) => ['active', 'paused'].includes(repos.meetings.get(id)?.status ?? ''))) {
      return { ok: false, reason: 'in-progress' };
    }
    for (const id of unique) await this.deps.forget(id);
    try {
      return { ok: true, deleted: repos.meetings.delete(unique) };
    } catch (e) {
      if (isStorageError(e) && e.code === 'meeting-in-progress') return { ok: false, reason: 'in-progress' };
      throw e;
    }
  }

  /** FR-HIS-005, 007: rỗng = bỏ bản sửa, về lời gốc máy nhận dạng. */
  editText(id: unknown, text: unknown): LiveSegment | null {
    return this.edit(id, text, (repos, sid, value) => repos.segments.editText(sid, value));
  }

  /** FR-HIS-006, 007: rỗng = bỏ bản sửa, về bản dịch máy / Claude. */
  editTranslation(id: unknown, text: unknown): LiveSegment | null {
    return this.edit(id, text, (repos, sid, value) => repos.segments.editTranslation(sid, value));
  }

  private edit(
    id: unknown,
    text: unknown,
    apply: (repos: Repositories, id: number, value: string | null) => unknown,
  ): LiveSegment | null {
    const repos = this.deps.repos;
    const sid = segmentId.safeParse(id);
    if (!repos || !sid.success || typeof text !== 'string' || text.length > MAX_SEGMENT) return null;
    if (!repos.segments.get(sid.data)) return null;
    const value = text.trim();
    apply(repos, sid.data, value === '' ? null : value);
    return toLiveSegment(repos.segments.require(sid.data));
  }

  private item(m: Meeting): HistoryItem {
    return {
      id: m.id,
      name: m.name,
      customer: m.customer,
      startedAt: m.startedAt ?? m.createdAt,
      durationMs: this.deps.durationMs(m.id),
      sourceLang: m.sourceLang,
      targetLang: m.targetLang,
      status: m.status,
      hasMemo: this.deps.repos?.memos.get(m.id) != null,
    };
  }

  private detail(m: Meeting): MeetingDetail {
    return { ...this.item(m), summary: toSummary(m), participants: m.participants, topic: m.topic };
  }
}
