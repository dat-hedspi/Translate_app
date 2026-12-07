import type { AudioSourceKind } from '@shared/audio/types';
import type { AudioSource } from './audio-source';
import { TypedEmitter } from './emitter';

/** Nguồn âm giả cho test (CLAUDE.md: test chỉ dùng Fake). */
export class FakeAudioSource extends TypedEmitter<{ frame: Int16Array; lost: undefined }> implements AudioSource {
  started = false;

  constructor(readonly kind: AudioSourceKind) {
    super();
  }

  async start(): Promise<void> {
    this.started = true;
  }

  async stop(): Promise<void> {
    this.started = false;
  }

  onFrame(listener: (pcm: Int16Array) => void): () => void {
    return this.on('frame', listener);
  }

  onDeviceLost(listener: () => void): () => void {
    return this.on('lost', listener);
  }

  emitFrame(pcm: Int16Array): void {
    this.emit('frame', pcm);
  }

  emitDeviceLost(): void {
    this.emit('lost', undefined);
  }
}
