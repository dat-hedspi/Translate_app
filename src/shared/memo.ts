/**
 * C12: memo cuộc họp (FR-MEMO-001..013), dùng chung main / renderer.
 * Memo hiển thị và sửa dưới dạng markdown; mốc thời gian dạng `[mm:ss]` hoặc `[h:mm:ss]` bấm được để nhảy tới câu.
 */
import type { MeetingSummary } from './meeting';
import type { VerifyErrorCode } from './meeting-live';

export type MemoStatus = 'none' | 'generating' | 'ready' | 'failed';

export interface MemoView {
  meetingId: string;
  meeting: MeetingSummary;
  status: MemoStatus;
  /** Memo hiện tại (bản người dùng sửa nếu có). null khi chưa có memo. */
  markdown: string | null;
  /** FR-MEMO-009: đang hiện bản người dùng đã sửa. */
  edited: boolean;
  /** Lần tạo gần nhất thất bại (FR-MEMO-011); memo cũ (nếu có) vẫn giữ. */
  error: VerifyErrorCode | null;
  updatedAt: number | null;
}

export type GenerateMemoResult = { ok: true; memo: MemoView } | { ok: false; reason: 'needs-confirm' | 'not-ended' };

export type PasteMemoResult = { ok: true; memo: MemoView } | { ok: false; reason: 'empty' | 'invalid' };

/** Mốc thời gian trong memo: `[12:34]` hoặc `[1:02:03]`. */
export const MEMO_TIME = /\[(\d{1,2}:)?\d{1,2}:\d{2}\]/g;

/** "mm:ss" hoặc "h:mm:ss" → ms; sai dạng → null. */
export function parseClock(text: string): number | null {
  const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [, h, mm, ss] = m;
  const sec = Number(h ?? 0) * 3600 + Number(mm) * 60 + Number(ss);
  return Number(ss) < 60 ? sec * 1000 : null;
}

/** Mốc thời gian theo đồng hồ cuộc họp: `mm:ss`, từ 1 giờ trở lên `h:mm:ss`. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hh = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return hh > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}
