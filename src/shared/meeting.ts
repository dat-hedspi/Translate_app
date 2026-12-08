/**
 * Kiểu dữ liệu tạo cuộc họp (C06) dùng chung cho main và renderer.
 * Ngôn ngữ dùng mã BCP-47 giống nhà cung cấp STT (ADR-003).
 */
import type { CaptureMode } from './audio/types';

export const MEETING_LANGUAGES = ['ja-JP', 'en-US', 'vi-VN'] as const;
export type MeetingLanguage = (typeof MEETING_LANGUAGES)[number];

export const CAPTURE_MODES = ['mic', 'system', 'both'] as const satisfies readonly CaptureMode[];

export const isMeetingLanguage = (v: unknown): v is MeetingLanguage =>
  typeof v === 'string' && (MEETING_LANGUAGES as readonly string[]).includes(v);

/** FR-MEET-006: lựa chọn lần trước; lần đầu Nhật → Việt. */
export interface MeetingSetupDefaults {
  sourceLang: MeetingLanguage;
  targetLang: MeetingLanguage;
  audioMode: CaptureMode;
  micDeviceId: string | null;
  /** Theo thứ tự chọn: bộ đứng trước được ưu tiên khi trùng thuật ngữ (FR-GLO-007). */
  glossaryIds: number[];
}

export const FIRST_RUN_DEFAULTS: MeetingSetupDefaults = {
  sourceLang: 'ja-JP',
  targetLang: 'vi-VN',
  audioMode: 'mic',
  micDeviceId: null,
  glossaryIds: [],
};

export interface GlossaryOption {
  id: number;
  name: string;
  termCount: number;
}

/** FR-GLO-007: cùng thuật ngữ gốc, khác cách dịch. `kept` là bộ được chọn trước (được dùng). */
export interface GlossaryConflict {
  src: string;
  kept: string;
  ignored: string;
}

export interface MeetingSummary {
  id: string;
  name: string;
  sourceLang: MeetingLanguage;
  targetLang: MeetingLanguage;
  audioMode: CaptureMode;
  status: 'active' | 'paused' | 'interrupted' | 'ended';
  startedAt: number | null;
}

export interface MeetingSetupInfo {
  defaults: MeetingSetupDefaults;
  glossaries: GlossaryOption[];
  /** FR-MEET-017: cuộc họp chưa kết thúc (nếu có) thì không tạo được cuộc họp mới. */
  unfinished: MeetingSummary | null;
}

export interface CreateMeetingInput {
  name: string;
  customer: string;
  participants: string;
  topic: string;
  sourceLang: MeetingLanguage;
  targetLang: MeetingLanguage;
  audioMode: CaptureMode;
  micDeviceId: string | null;
  glossaryIds: number[];
}

export type CreateMeetingError = 'invalid' | 'empty-name' | 'same-language' | 'not-ready' | 'meeting-in-progress';

export type CreateMeetingResult = { ok: true; meeting: MeetingSummary } | { ok: false; reason: CreateMeetingError };
