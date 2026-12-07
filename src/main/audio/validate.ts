import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import type { PermissionReason } from '@shared/ipc-contract';

/** Kiểm tra tham số IPC từ renderer (không tin dữ liệu đầu vào). */
export function isCaptureMode(v: unknown): v is CaptureMode {
  return v === 'mic' || v === 'system' || v === 'both';
}

export function isSourceKind(v: unknown): v is AudioSourceKind {
  return v === 'mic' || v === 'system';
}

const RENDERER_ERRORS = [
  'device-lost',
  'mic-denied',
  'screen-denied',
  'system-audio-denied',
  'linux-tool-missing',
  'capture-failed',
];

export function isRendererError(v: unknown): v is 'device-lost' | PermissionReason {
  return typeof v === 'string' && RENDERER_ERRORS.includes(v);
}

/** Khung hợp lệ: ArrayBuffer, số byte chẵn, tối đa 1 giây 16 kHz. */
export function toPcmFrame(v: unknown): Int16Array | null {
  if (!(v instanceof ArrayBuffer) || v.byteLength === 0 || v.byteLength % 2 !== 0 || v.byteLength > 32000) return null;
  return new Int16Array(v);
}

export function clampRecordSeconds(v: unknown): number {
  const n = typeof v === 'object' && v !== null && 'seconds' in v ? Number((v as { seconds: unknown }).seconds) : NaN;
  return Number.isFinite(n) ? Math.min(60, Math.max(0.1, n)) : 10;
}
