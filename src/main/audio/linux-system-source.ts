import { execFile, spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { FRAME_SAMPLES, TARGET_SAMPLE_RATE } from '@shared/audio/types';
import type { AudioSource } from './audio-source';
import { TypedEmitter } from './emitter';
import { PcmChunker } from './pcm-chunker';

/**
 * Âm thanh hệ thống trên Linux (ADR-002, chốt sau spike C01):
 * chạy `parec` thu nguồn @DEFAULT_MONITOR@, PulseAudio/PipeWire tự đổi về 16 kHz mono s16le.
 * Chromium không liệt kê nguồn monitor làm micro, và loopback qua getDisplayMedia trên Linux không ổn định.
 */
export const PAREC_ARGS = [
  '--device=@DEFAULT_MONITOR@',
  '--format=s16le',
  `--rate=${TARGET_SAMPLE_RATE}`,
  '--channels=1',
  '--raw',
  `--latency=${FRAME_SAMPLES * 2}`,
];

export function isParecAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('parec', ['--version'], { timeout: 3000 }, (err) => resolve(!err));
  });
}

export class LinuxSystemSource extends TypedEmitter<{ frame: Int16Array; lost: undefined }> implements AudioSource {
  readonly kind = 'system' as const;
  private proc: ChildProcessWithoutNullStreams | null = null;
  private stopping = false;

  async start(): Promise<void> {
    if (this.proc) return;
    this.stopping = false;
    const chunker = new PcmChunker(FRAME_SAMPLES, (f) => this.emit('frame', f));
    const proc = spawn('parec', PAREC_ARGS);
    this.proc = proc;
    proc.stdout.on('data', (b: Buffer) => chunker.push(new Uint8Array(b.buffer, b.byteOffset, b.byteLength)));
    proc.stderr.resume();

    await new Promise<void>((resolve, reject) => {
      proc.once('spawn', () => resolve());
      proc.once('error', (err) => {
        this.proc = null;
        reject(err);
      });
    });

    proc.once('exit', () => {
      const unexpected = !this.stopping;
      this.proc = null;
      if (unexpected) this.emit('lost', undefined);
    });
  }

  async stop(): Promise<void> {
    const proc = this.proc;
    if (!proc) return;
    this.stopping = true;
    await new Promise<void>((resolve) => {
      proc.once('exit', () => resolve());
      proc.kill('SIGTERM');
    });
  }

  onFrame(listener: (pcm: Int16Array) => void): () => void {
    return this.on('frame', listener);
  }

  onDeviceLost(listener: () => void): () => void {
    return this.on('lost', listener);
  }
}
