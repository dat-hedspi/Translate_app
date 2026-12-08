/**
 * C07: dữ liệu realtime của màn họp, main → renderer qua sự kiện `meeting:live`.
 * Nội dung câu chỉ đi qua IPC, không ghi log (CLAUDE.md).
 */
import type { AudioSourceKind, CaptureMode } from './audio/types';
import type { MeetingSummary } from './meeting';
import type { StartCaptureResult } from './ipc-contract';

export type LiveTranslationState = 'pending' | 'done' | 'failed' | 'skipped';

/** Câu đã chốt, đã lưu CSDL (FR-TRN-010). */
export interface LiveSegment {
  id: number;
  tStartMs: number;
  tEndMs: number;
  /** FR-SPK-004: Micro hay Online. */
  sourceChannel: AudioSourceKind;
  /** Khóa người nói ổn định trong cuộc họp, vd `mic:1`; null = "Không xác định" (FR-SPK-005). */
  speakerLabel: string | null;
  lang: string | null;
  text: string;
  /** FR-TRN-013: "có thể chưa chính xác". */
  lowConfidence: boolean;
  /** `skipped` = "Không dịch" (FR-TRN-009). */
  translationState: LiveTranslationState;
  translation: string | null;
  /** FR-DSP-010. */
  important: boolean;
  /** FR-TRN-018: chưa kiểm tra / Đã kiểm tra / Đã sửa theo ngữ cảnh. */
  verifyStatus: 'unchecked' | 'checked' | 'fixed';
  /** FR-TRN-020: bản dịch máy ban đầu, để xem lại khi Claude đã sửa. */
  translationMt: string | null;
  /** FR-HIS-007: người dùng đã sửa tay lời gốc / bản dịch. */
  textEdited: boolean;
  translationEdited: boolean;
}

/** Lý do không kiểm tra được bằng Claude Code (FR-TRN-021). */
export type VerifyErrorCode = 'not-installed' | 'not-logged-in' | 'quota' | 'timeout' | 'bad-output' | 'error';

/** Thời gian họp (không tính lúc tạm dừng). Renderer tự đếm tiếp khi `running`. */
export interface MeetingClock {
  elapsedMs: number;
  running: boolean;
}

export type MeetingLiveEvent =
  /** FR-TRN-002: câu đang nói. `text` rỗng = xóa dòng tạm của kênh đó. */
  | { type: 'partial'; meetingId: string; channel: AudioSourceKind; text: string; translation: string }
  /** Câu mới chốt, hoặc câu cũ vừa có bản dịch. */
  | { type: 'segment'; meetingId: string; segment: LiveSegment; fixedNow?: boolean }
  /** FR-TRN-006: bản dịch tạm của một câu đã chốt, chờ bản dịch chốt. */
  | { type: 'translation-draft'; meetingId: string; segmentId: number; text: string }
  | { type: 'state'; meeting: MeetingSummary; clock: MeetingClock }
  /** FR-TRN-021: báo một lần mỗi cuộc họp; cuộc họp vẫn chạy với bản dịch máy. */
  | { type: 'verify-error'; meetingId: string; code: VerifyErrorCode }
  /** Lỗi dịch vụ nhận dạng không tự khắc phục được (key, hạn mức, thiết bị); cuộc họp chuyển Gián đoạn. */
  | { type: 'error'; meetingId: string; code: 'auth' | 'quota' | 'network' | 'device-lost' | 'unknown' }
  /**
   * C09, FR-TRN-012, 014, 015, 017: mất kết nối thì vẫn thu âm và giữ tạm; có mạng lại thì dịch bù.
   * `heldMs`: âm thanh đang giữ tạm; `full`: đã quá giới hạn, phần sau là khoảng trống từ `gapFromMs`.
   */
  | {
      type: 'connection';
      meetingId: string;
      online: boolean;
      heldMs: number;
      limitMs: number;
      full: boolean;
      gapFromMs: number | null;
      catchingUp: boolean;
    }
  /** FR-AUD-005: không có âm thanh đầu vào liên tục quá ngưỡng (mặc định 30 giây). */
  | { type: 'silence'; meetingId: string; silent: boolean }
  /** C09 (ADR-002): câu micro trùng với câu âm thanh hệ thống bị bỏ. */
  | { type: 'segment-removed'; meetingId: string; segmentId: number };

/** Kết quả mở / tiếp tục phiên: renderer tự thu các nguồn trong `capture.rendererCaptures`. */
export type SessionResult =
  | {
      ok: true;
      meeting: MeetingSummary;
      micDeviceId: string | null;
      clock: MeetingClock;
      /** null khi cuộc họp không ở trạng thái Đang họp (không thu âm). */
      capture: StartCaptureResult | null;
    }
  | { ok: false; reason: 'not-found' | 'ended' | 'invalid-state' | 'no-key' | 'stt-failed' | 'busy' };

export interface ChangeSourceInput {
  audioMode: CaptureMode;
  micDeviceId: string | null;
}

/** FR-SPK-002: tên người dùng đặt cho một nhãn; null = "Người nói N". */
export interface SpeakerName {
  label: string;
  displayName: string | null;
}

export interface LiveNote {
  id: number;
  tMs: number;
  text: string;
}

/** FR-DSP-008, 009: cỡ chữ và bố cục hai khung, nhớ cho lần sau. */
export const FONT_SCALES = ['s', 'm', 'l', 'xl'] as const;
export type FontScale = (typeof FONT_SCALES)[number];
export const PANE_LAYOUTS = ['lr', 'tb'] as const;
export type PaneLayout = (typeof PANE_LAYOUTS)[number];

export interface DisplayPrefs {
  fontScale: FontScale;
  layout: PaneLayout;
}

export const DEFAULT_DISPLAY_PREFS: DisplayPrefs = { fontScale: 'm', layout: 'lr' };
