/** Lỗi của tầng lưu trữ. Thông điệp không chứa nội dung cuộc họp hay khóa (NFR-SEC-002, NFR-OBS-001). */
export type StorageErrorCode =
  /** Hệ điều hành không cho mã hóa (chưa có kho khóa, app chưa ready). */
  | 'encryption-unavailable'
  /** Có file khóa nhưng không giải mã được: chép sang máy/tài khoản khác, hoặc kho khóa bị đặt lại. */
  | 'key-unreadable'
  /** Có CSDL nhưng mất file khóa: không tự tạo khóa mới vì sẽ mất quyền đọc dữ liệu cũ. */
  | 'key-missing'
  /** Khóa không mở được CSDL. */
  | 'wrong-key'
  /** CSDL được tạo bởi bản app mới hơn. */
  | 'schema-too-new'
  | 'not-found'
  /** Không xóa cuộc họp đang họp / tạm dừng (FR-HIS-012). */
  | 'meeting-in-progress'
  /** Thuật ngữ gốc đã có trong bộ với cùng ngôn ngữ (FR-GLO-005). */
  | 'duplicate-term'
  /** Thiếu thuật ngữ gốc hoặc thiếu cách dịch (FR-GLO-003). */
  | 'invalid-term';

export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    message: string = code,
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

export function isStorageError(e: unknown, code?: StorageErrorCode): e is StorageError {
  return e instanceof StorageError && (code === undefined || e.code === code);
}
