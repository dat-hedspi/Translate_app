import type { StorageErrorCode } from './storage/errors';

/**
 * Log chẩn đoán tối thiểu (NFR-OBS-001). Chỉ nhận mã sự kiện cố định, không nhận chuỗi tự do,
 * nên không thể lỡ ghi nội dung cuộc họp hay API key. Ghi ra file bằng electron-log làm ở chunk sau (ADR-007).
 */
export type LogCode =
  `storage:${StorageErrorCode | 'unknown'}` | 'storage:weak-protection' | 'meeting:interrupted-on-startup';

export function logEvent(level: 'warn' | 'error', code: LogCode): void {
  process.stderr.write(`[${new Date().toISOString()}] ${level} ${code}\n`);
}
