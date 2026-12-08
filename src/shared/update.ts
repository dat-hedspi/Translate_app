/** C16: cập nhật phiên bản (FR-SYS-002..005). */
export type UpdatePhase =
  | 'idle'
  | 'unsupported' // bản chạy từ mã nguồn / không có cấu hình phát hành
  | 'checking'
  | 'none' // đang là bản mới nhất
  | 'available'
  | 'downloading'
  | 'ready' // đã tải xong, chờ khởi động lại
  | 'error';

export interface UpdateState {
  phase: UpdatePhase;
  current: string;
  /** Phiên bản mới (khi available / downloading / ready). */
  version: string | null;
  percent: number | null;
  /** macOS chưa ký số: không tự cài được, chỉ mở trang tải về. */
  manualOnly: boolean;
  error: 'network' | 'failed' | null;
}

export type UpdateActionResult = { ok: true } | { ok: false; reason: 'meeting' | 'not-available' };
