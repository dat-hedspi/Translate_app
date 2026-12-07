import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import type { SttLanguage } from '../providers/stt/types';

/** Trạng thái cuộc họp (UC-02..04, FR-MEET-008..016). "Gián đoạn" do C15 đặt khi mở app. */
export type MeetingStatus = 'active' | 'paused' | 'interrupted' | 'ended';

export interface Meeting {
  id: string;
  name: string;
  customer: string | null;
  participants: string | null;
  topic: string | null;
  sourceLang: SttLanguage;
  targetLang: SttLanguage;
  audioMode: CaptureMode;
  micDeviceId: string | null;
  status: MeetingStatus;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  updatedAt: number;
}

export interface NewMeeting {
  name: string;
  customer?: string | null;
  participants?: string | null;
  topic?: string | null;
  sourceLang: SttLanguage;
  targetLang: SttLanguage;
  audioMode: CaptureMode;
  micDeviceId?: string | null;
  status?: MeetingStatus;
  startedAt?: number | null;
}

export type MeetingInfoPatch = Partial<Pick<Meeting, 'name' | 'customer' | 'participants' | 'topic' | 'micDeviceId'>>;

/**
 * Trạng thái dịch của câu: `pending` đang chờ bản dịch; `done` có bản dịch; `failed` dịch thất bại,
 * hiện "Chưa dịch" và dịch lại sau (FR-TRN-011); `skipped` khác cặp ngôn ngữ nên không dịch (FR-TRN-009).
 */
export type TranslationState = 'pending' | 'done' | 'failed' | 'skipped';
/** Trạng thái kiểm tra theo ngữ cảnh (FR-TRN-018). */
export type VerifyStatus = 'unchecked' | 'checked' | 'fixed';

export interface Segment {
  id: number;
  meetingId: string;
  tStartMs: number;
  tEndMs: number;
  sourceChannel: AudioSourceKind;
  /** null = "Không xác định" (FR-SPK-005). */
  speakerLabel: string | null;
  lang: string | null;
  /** Lời gốc nhận dạng được. */
  text: string;
  /** Lời gốc người dùng sửa tay (FR-HIS-005); null = chưa sửa. */
  textEdited: string | null;
  confidence: number | null;
  lowConfidence: boolean;
  translationState: TranslationState;
  /** Bản dịch máy ban đầu, giữ để người dùng xem lại khi Claude đã sửa (FR-TRN-020). */
  translationMt: string | null;
  /** Bản dịch hiện tại: bản máy, hoặc bản Claude đã sửa theo ngữ cảnh. */
  translation: string | null;
  /** Bản dịch người dùng sửa tay (FR-HIS-006). Claude không ghi đè (FR-TRN-022). */
  translationEdited: string | null;
  verifyStatus: VerifyStatus;
  important: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NewSegment {
  meetingId: string;
  tStartMs: number;
  tEndMs: number;
  sourceChannel: AudioSourceKind;
  speakerLabel: string | null;
  lang: string | null;
  text: string;
  confidence?: number | null;
  lowConfidence?: boolean;
  translationState?: TranslationState;
  translation?: string | null;
}

export interface Speaker {
  meetingId: string;
  label: string;
  /** Tên người dùng đặt (FR-SPK-002); null = hiển thị "Người nói N". */
  displayName: string | null;
}

export interface Note {
  id: number;
  meetingId: string;
  tMs: number;
  text: string;
  createdAt: number;
  updatedAt: number;
}

export interface Memo {
  meetingId: string;
  /** JSON memo do Claude Code tạo (schema ở C12). */
  contentJson: string;
  /** JSON memo người dùng đã sửa (FR-MEMO-009); null = chưa sửa. */
  editedJson: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface Glossary {
  id: number;
  name: string;
  createdAt: number;
  updatedAt: number;
}

export interface Term {
  id: number;
  glossaryId: number;
  src: string;
  srcLang: SttLanguage;
  vi: string | null;
  en: string | null;
  ja: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface TermInput {
  src: string;
  srcLang: SttLanguage;
  vi?: string | null;
  en?: string | null;
  ja?: string | null;
}

/** Sự kiện trong cuộc họp ghi vào bản ghi (ADR-005). */
export const MEETING_EVENT_TYPES = [
  'pause',
  'resume',
  'swap-direction',
  'source-change',
  'disconnect',
  'reconnect',
  'gap',
] as const;
export type MeetingEventType = (typeof MEETING_EVENT_TYPES)[number];

export interface MeetingEvent {
  id: number;
  meetingId: string;
  tMs: number;
  type: MeetingEventType;
  dataJson: string | null;
  createdAt: number;
}
