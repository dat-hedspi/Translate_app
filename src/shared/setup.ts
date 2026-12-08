/**
 * Kiểu dữ liệu cho Cài đặt và trạng thái sẵn sàng trước khi họp (C05).
 * Không bao giờ chứa key đầy đủ: renderer chỉ thấy 4 ký tự cuối (FR-CFG-003).
 */

/** `unverified`: đã lưu khi không kết nối được Soniox để kiểm tra (FR-CFG-001: "chưa kiểm tra được"). */
export type SonioxKeyState = 'missing' | 'valid' | 'unverified';

export interface SonioxKeyStatus {
  state: SonioxKeyState;
  /** 4 ký tự cuối; null khi chưa có key. */
  last4: string | null;
}

/** FR-CFG-007. `error`: chạy được lệnh nhưng không đọc được kết quả. */
export type ClaudeCodeState = 'ready' | 'not-installed' | 'not-logged-in' | 'error';

export interface ClaudeCodeStatus {
  state: ClaudeCodeState;
  /** Ví dụ "2.1.333"; null khi chưa cài hoặc không đọc được. */
  version: string | null;
}

/** `weak`: Linux không có kho khóa, khóa CSDL chỉ được che. `error`: không mở được CSDL. */
export type StorageState = 'ok' | 'weak' | 'error';

export interface SetupStatus {
  soniox: SonioxKeyStatus;
  claudeCode: ClaudeCodeStatus;
  storage: StorageState;
  /** FR-CFG-005: chỉ chặn khi thiếu key Soniox hoặc CSDL lỗi; thiếu Claude Code chỉ cảnh báo. */
  canStartMeeting: boolean;
}

export type SaveSonioxKeyResult =
  | { ok: true; status: SonioxKeyStatus }
  /** `detail`: lý do Soniox trả về (FR-CFG-002), đã bỏ key nếu có. */
  | { ok: false; reason: 'invalid'; detail: string }
  | { ok: false; reason: 'empty' | 'storage' };

export const canStartMeeting = (soniox: SonioxKeyStatus, storage: StorageState): boolean =>
  soniox.state !== 'missing' && storage !== 'error';

export const maskKey = (last4: string | null): string => (last4 ? `••••••••${last4}` : '');
