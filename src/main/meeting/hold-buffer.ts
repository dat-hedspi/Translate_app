/**
 * C09: âm thanh giữ tạm khi mất kết nối (FR-TRN-014, NFR-REL-002, NFR-SEC-005).
 * Giữ trong RAM, không ghi đĩa: 10 phút PCM 16 kHz mono Int16 ≈ 19 MB mỗi nguồn. Xong thì ghi đè 0 rồi bỏ.
 */
import { TARGET_SAMPLE_RATE } from '@shared/audio/types';

export const HOLD_LIMIT_MS = 10 * 60_000;

export class AudioHoldBuffer {
  private chunks: Int16Array[] = [];
  private samples = 0;

  constructor(private readonly limitMs = HOLD_LIMIT_MS) {}

  /** false khi đã đầy (khung này không được giữ). */
  push(pcm: Int16Array): boolean {
    if (this.durationMs >= this.limitMs) return false;
    this.chunks.push(pcm.slice());
    this.samples += pcm.length;
    return true;
  }

  get durationMs(): number {
    return Math.round((this.samples * 1000) / TARGET_SAMPLE_RATE);
  }

  get full(): boolean {
    return this.durationMs >= this.limitMs;
  }

  /** Các khung theo thứ tự đã nhận. */
  frames(): readonly Int16Array[] {
    return this.chunks;
  }

  /** NFR-SEC-005: xóa khỏi bộ nhớ ngay khi dịch bù xong. */
  wipe(): void {
    for (const c of this.chunks) c.fill(0);
    this.chunks = [];
    this.samples = 0;
  }
}
