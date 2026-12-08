/** C13: lịch sử cuộc họp (FR-HIS-001..012), dùng chung main / renderer. */
import type { MeetingLanguage, MeetingSummary } from './meeting';
import type { LiveSegment, VerifyErrorCode } from './meeting-live';

export interface HistoryFilter {
  name?: string;
  customer?: string;
  /** Mốc ms (đầu ngày theo giờ máy) / (cuối ngày); null = không lọc. */
  fromMs?: number | null;
  toMs?: number | null;
  keyword?: string;
}

export interface HistoryItem {
  id: string;
  name: string;
  customer: string | null;
  startedAt: number;
  durationMs: number;
  sourceLang: MeetingLanguage;
  targetLang: MeetingLanguage;
  status: MeetingSummary['status'];
  hasMemo: boolean;
}

export interface MeetingDetail extends HistoryItem {
  summary: MeetingSummary;
  participants: string | null;
  topic: string | null;
}

export interface MeetingInfoInput {
  name: string;
  customer: string;
  participants: string;
  topic: string;
}

export type UpdateInfoResult = { ok: true; meeting: MeetingDetail } | { ok: false; reason: 'empty-name' | 'invalid' };

export type DeleteMeetingsResult = { ok: true; deleted: number } | { ok: false; reason: 'in-progress' | 'invalid' };

export type RetranslateResult = { ok: true; segment: LiveSegment } | { ok: false; code: VerifyErrorCode | 'not-found' };
