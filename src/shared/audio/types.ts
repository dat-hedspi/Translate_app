/** Tần số lấy mẫu gửi cho STT (ADR-002): PCM 16 kHz mono 16-bit. */
export const TARGET_SAMPLE_RATE = 16000;
/** Mỗi khung gửi từ nguồn âm về main dài 100 ms. */
export const FRAME_SAMPLES = 1600;

/** Loại nguồn âm (FR-AUD-001..003). */
export type AudioSourceKind = 'mic' | 'system';
/** Chế độ thu: micro, âm thanh hệ thống, hoặc cả hai (hai luồng riêng). */
export type CaptureMode = 'mic' | 'system' | 'both';

export function kindsForMode(mode: CaptureMode): AudioSourceKind[] {
  return mode === 'both' ? ['mic', 'system'] : [mode];
}
