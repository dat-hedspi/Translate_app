import { readFileSync, writeFileSync } from 'node:fs';
import { floatToInt16 } from '../../src/shared/audio/pcm';
import { StreamingResampler } from '../../src/shared/audio/resample';
import { TARGET_SAMPLE_RATE } from '../../src/shared/audio/types';
import { decodeWav, encodeWav } from '../../src/shared/audio/wav';

/** Đọc WAV bất kỳ (PCM 16-bit), trộn về mono, đổi về 16 kHz Int16. */
export function readWav16kMono(path: string): Int16Array {
  const { sampleRate, channels } = decodeWav(new Uint8Array(readFileSync(path)));
  const len = channels[0]?.length ?? 0;
  const mono = new Float32Array(len);
  for (const ch of channels) for (let i = 0; i < len; i++) mono[i] = (mono[i] ?? 0) + (ch[i] ?? 0) / channels.length;
  if (sampleRate === TARGET_SAMPLE_RATE) return floatToInt16(mono);
  const r = new StreamingResampler(sampleRate, TARGET_SAMPLE_RATE);
  const a = r.process(mono);
  const b = r.flush();
  const out = new Float32Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return floatToInt16(out);
}

export function writeWav16k(path: string, samples: Int16Array): void {
  writeFileSync(path, encodeWav(samples, TARGET_SAMPLE_RATE));
}
