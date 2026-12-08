/**
 * C15: Kiểm tra thiết bị.
 * - FR-SYS-006: thu thử từ nguồn âm đã chọn (mức âm qua sự kiện `audio:level` sẵn có) và nhận dạng thử bằng Soniox
 *   (chỉ nhận dạng, không dịch), tối đa 20 giây.
 * - FR-SYS-007: kiểm tra Internet, key Soniox (gọi Soniox thật), Claude Code; báo từng mục.
 * Không chạy khi đang có cuộc họp mở (dùng chung bộ thu âm). Không ghi lời nói vào log.
 */
import { kindsForMode, type AudioSourceKind } from '@shared/audio/types';
import type { ConnectionCheck, DeviceTestEvent, DeviceTestInput, DeviceTestStart } from '@shared/device-check';
import { CAPTURE_MODES } from '@shared/meeting';
import type { ClaudeCodeStatus } from '@shared/setup';
import type { AudioPort } from '../meeting/meeting-session';
import type { SttProvider, SttSession } from '../providers/stt/types';

export const TEST_SECONDS = 20;

export interface DeviceCheckDeps {
  recheckSavedKey(): Promise<ConnectionCheck['soniox']>;
  checkClaudeCode(): Promise<ClaudeCodeStatus>;
  isOnline(): boolean;
  audio: AudioPort;
  createProvider(): SttProvider | null;
  /** Đang có cuộc họp mở (bộ thu âm đang được dùng). */
  busy(): boolean;
  emit(e: DeviceTestEvent): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(h: unknown): void;
}

export class DeviceCheckService {
  private sessions = new Map<AudioSourceKind, SttSession>();
  private unsubs: (() => void)[] = [];
  private timer: unknown = null;
  private running = false;

  constructor(private readonly deps: DeviceCheckDeps) {}

  /** FR-SYS-007. */
  async checkConnections(): Promise<ConnectionCheck> {
    const [soniox, claude] = await Promise.all([this.deps.recheckSavedKey(), this.deps.checkClaudeCode()]);
    return { internet: this.deps.isOnline() ? 'ok' : 'offline', soniox, claudeCode: claude.state };
  }

  /** FR-SYS-006. Renderer tự thu các nguồn trong `capture.rendererCaptures` như khi họp. */
  async start(input: unknown): Promise<DeviceTestStart> {
    const parsed = parseInput(input);
    if (!parsed || this.deps.busy() || this.running) return { ok: false, reason: 'busy' };
    const provider = this.deps.createProvider();
    if (!provider) return { ok: false, reason: 'no-key' };
    this.running = true;
    try {
      for (const kind of kindsForMode(parsed.mode)) {
        const stt = await provider.start({ languages: ['vi-VN', 'en-US', 'ja-JP'], phraseList: [] });
        this.unsubs.push(
          stt.onEvent((e) => {
            if (e.type === 'translation') return;
            this.deps.emit({ type: 'transcript', kind, text: e.text, final: e.type === 'final' });
          }),
          stt.onError(() => void this.stop('error')),
        );
        this.sessions.set(kind, stt);
      }
    } catch {
      await this.stop('error');
      return { ok: false, reason: 'stt-failed' };
    }
    this.unsubs.push(
      this.deps.audio.on('frame', ({ kind, pcm }) => {
        try {
          this.sessions.get(kind)?.write(pcm);
        } catch {
          // phiên đang đóng
        }
      }),
    );
    const capture = await this.deps.audio.start({ mode: parsed.mode });
    if (!capture.ok) {
      await this.stop('error');
      return { ok: true, capture, seconds: 0 };
    }
    this.timer = this.deps.setTimer(() => void this.stop('timeout'), TEST_SECONDS * 1000);
    return { ok: true, capture, seconds: TEST_SECONDS };
  }

  async stop(reason: 'timeout' | 'user' | 'error' = 'user'): Promise<void> {
    if (!this.running) return;
    this.running = false;
    if (this.timer !== null) this.deps.clearTimer(this.timer);
    this.timer = null;
    await this.deps.audio.stop();
    const sessions = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.all(sessions.map((s) => s.stop().catch(() => undefined)));
    for (const u of this.unsubs.splice(0)) u();
    this.deps.emit({ type: 'stopped', reason });
  }
}

function parseInput(input: unknown): DeviceTestInput | null {
  if (typeof input !== 'object' || input === null) return null;
  const { mode, micDeviceId } = input as Record<string, unknown>;
  if (typeof mode !== 'string' || !(CAPTURE_MODES as readonly string[]).includes(mode)) return null;
  if (micDeviceId !== null && typeof micDeviceId !== 'string') return null;
  return { mode: mode as DeviceTestInput['mode'], micDeviceId };
}
