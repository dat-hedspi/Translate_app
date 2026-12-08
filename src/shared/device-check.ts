/** C15: kiểm tra thiết bị (FR-SYS-006, 007). */
import type { AudioSourceKind, CaptureMode } from './audio/types';
import type { StartCaptureResult } from './ipc-contract';
import type { ClaudeCodeStatus } from './setup';

export interface ConnectionCheck {
  internet: 'ok' | 'offline';
  soniox: 'valid' | 'invalid' | 'unreachable' | 'missing';
  claudeCode: ClaudeCodeStatus['state'];
}

export interface DeviceTestInput {
  mode: CaptureMode;
  micDeviceId: string | null;
}

export type DeviceTestStart =
  { ok: true; capture: StartCaptureResult; seconds: number } | { ok: false; reason: 'busy' | 'no-key' | 'stt-failed' };

export type DeviceTestEvent =
  | { type: 'transcript'; kind: AudioSourceKind; text: string; final: boolean }
  | { type: 'stopped'; reason: 'timeout' | 'user' | 'error' };
