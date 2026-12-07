import type { AudioSourceKind } from '@shared/audio/types';

/**
 * Một nguồn âm chạy ở main process (C01). Khung phát ra là PCM 16 kHz mono Int16, 100 ms.
 * Nguồn do renderer thu (micro, loopback trên Windows/macOS) không cần class này:
 * renderer gửi khung qua kênh `audio:frame` và `AudioCaptureService.pushRendererFrame`.
 */
export interface AudioSource {
  readonly kind: AudioSourceKind;
  start(): Promise<void>;
  stop(): Promise<void>;
  onFrame(listener: (pcm: Int16Array) => void): () => void;
  onDeviceLost(listener: () => void): () => void;
}
