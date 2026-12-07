import { join } from 'node:path';
import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import { TARGET_SAMPLE_RATE, kindsForMode } from '@shared/audio/types';
import { levelFromInt16 } from '@shared/audio/pcm';
import { encodeWav } from '@shared/audio/wav';
import type { PermissionIssue, RecordingFile, StartCaptureResult } from '@shared/ipc-contract';
import type { AudioSource } from './audio-source';
import { TypedEmitter } from './emitter';

export interface CaptureDeps {
  platform: NodeJS.Platform;
  checkPermissions(mode: CaptureMode): Promise<PermissionIssue[]>;
  createLinuxSystemSource(): AudioSource;
  writeFile(path: string, data: Uint8Array): Promise<void>;
  recordingsDir: string;
  now(): Date;
}

type CaptureEvents = {
  frame: { kind: AudioSourceKind; pcm: Int16Array };
  level: { kind: AudioSourceKind; level: number };
  'device-lost': { kind: AudioSourceKind };
};

interface ActiveRecording {
  samplesNeeded: number;
  chunks: Map<AudioSourceKind, Int16Array[]>;
  collected: Map<AudioSourceKind, number>;
  finish: () => void;
}

/**
 * Điều phối thu âm (C01). Mọi khung PCM 16 kHz đều về đây, dù do renderer thu (micro, loopback
 * Windows/macOS) hay do main thu (`parec` trên Linux). Các chunk sau (STT) đăng ký sự kiện `frame`.
 */
export class AudioCaptureService extends TypedEmitter<CaptureEvents> {
  private active = new Set<AudioSourceKind>();
  private mainSources: AudioSource[] = [];
  private unsubs: (() => void)[] = [];
  private recording: ActiveRecording | null = null;

  constructor(private readonly deps: CaptureDeps) {
    super();
  }

  isRunning(): boolean {
    return this.active.size > 0;
  }

  async start(req: { mode: CaptureMode }): Promise<StartCaptureResult> {
    await this.stop();
    const issues = await this.deps.checkPermissions(req.mode);
    if (issues.length > 0) return { ok: false, issues };

    const rendererCaptures: AudioSourceKind[] = [];
    for (const kind of kindsForMode(req.mode)) {
      if (kind === 'system' && this.deps.platform === 'linux') {
        const source = this.deps.createLinuxSystemSource();
        this.unsubs.push(
          source.onFrame((pcm) => this.handleFrame('system', pcm)),
          source.onDeviceLost(() => this.emit('device-lost', { kind: 'system' })),
        );
        try {
          await source.start();
        } catch {
          await this.stop();
          return { ok: false, issues: [{ source: 'system', reason: 'capture-failed' }] };
        }
        this.mainSources.push(source);
      } else {
        rendererCaptures.push(kind);
      }
      this.active.add(kind);
    }
    return { ok: true, rendererCaptures };
  }

  async stop(): Promise<void> {
    for (const u of this.unsubs) u();
    this.unsubs = [];
    await Promise.all(this.mainSources.map((s) => s.stop()));
    this.mainSources = [];
    this.active.clear();
    this.recording?.finish();
  }

  pushRendererFrame(kind: AudioSourceKind, pcm: Int16Array): void {
    this.handleFrame(kind, pcm);
  }

  reportRendererFailure(kind: AudioSourceKind): void {
    if (this.active.has(kind)) this.emit('device-lost', { kind });
  }

  /** Ghi thử `seconds` giây từ các nguồn đang chạy; dừng sớm thì lưu phần đã có. */
  record(seconds: number): Promise<RecordingFile[]> {
    if (this.recording) return Promise.reject(new Error('Đang ghi'));
    return new Promise<RecordingFile[]>((resolve, reject) => {
      const stamp = this.deps.now().toISOString().slice(0, 19).replace(/:/g, '-');
      const rec: ActiveRecording = {
        samplesNeeded: Math.round(seconds * TARGET_SAMPLE_RATE),
        chunks: new Map(),
        collected: new Map(),
        finish: () => {
          if (this.recording !== rec) return;
          this.recording = null;
          this.saveRecording(rec, stamp).then(resolve, reject);
        },
      };
      this.recording = rec;
      if (!this.isRunning()) rec.finish();
    });
  }

  private handleFrame(kind: AudioSourceKind, pcm: Int16Array): void {
    if (!this.active.has(kind)) return;
    this.emit('frame', { kind, pcm });
    this.emit('level', { kind, level: levelFromInt16(pcm) });

    const rec = this.recording;
    if (!rec) return;
    const list = rec.chunks.get(kind) ?? [];
    list.push(pcm);
    rec.chunks.set(kind, list);
    rec.collected.set(kind, (rec.collected.get(kind) ?? 0) + pcm.length);
    const done = [...this.active].every((k) => (rec.collected.get(k) ?? 0) >= rec.samplesNeeded);
    if (done) rec.finish();
  }

  private async saveRecording(rec: ActiveRecording, stamp: string): Promise<RecordingFile[]> {
    const files: RecordingFile[] = [];
    for (const [kind, chunks] of rec.chunks) {
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const samples = new Int16Array(total);
      let o = 0;
      for (const c of chunks) {
        samples.set(c, o);
        o += c.length;
      }
      const path = join(this.deps.recordingsDir, `${stamp}-${kind}.wav`);
      await this.deps.writeFile(path, encodeWav(samples, TARGET_SAMPLE_RATE));
      files.push({ kind, path, seconds: total / TARGET_SAMPLE_RATE });
    }
    return files;
  }
}
