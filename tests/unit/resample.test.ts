import { describe, expect, it } from 'vitest';
import { StreamingResampler } from '../../src/shared/audio/resample';

function sine(freq: number, rate: number, n: number, amp = 0.5): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / rate);
  return out;
}

function rms(x: Float32Array, from = 0, to = x.length): number {
  let s = 0;
  for (let i = from; i < to; i++) s += (x[i] ?? 0) ** 2;
  return Math.sqrt(s / (to - from));
}

function runAll(r: StreamingResampler, input: Float32Array, chunk: number): Float32Array {
  const parts: Float32Array[] = [];
  for (let i = 0; i < input.length; i += chunk) parts.push(r.process(input.subarray(i, i + chunk)));
  parts.push(r.flush());
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Float32Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

describe('StreamingResampler', () => {
  it('AT-C01: 1 giây 48 kHz ra đúng 16000 mẫu 16 kHz', () => {
    const out = runAll(new StreamingResampler(48000, 16000), sine(440, 48000, 48000), 128);
    expect(out.length).toBe(16000);
  });

  it('AT-C01: 1 giây 44.1 kHz ra đúng 16000 mẫu 16 kHz', () => {
    const out = runAll(new StreamingResampler(44100, 16000), sine(440, 44100, 44100), 441);
    expect(out.length).toBe(16000);
  });

  it('AT-C01: xử lý theo khối nhỏ cho kết quả giống xử lý một lần', () => {
    const input = sine(1000, 48000, 9600);
    const once = runAll(new StreamingResampler(48000, 16000), input, input.length);
    const chunked = runAll(new StreamingResampler(48000, 16000), input, 37);
    expect(chunked.length).toBe(once.length);
    for (let i = 0; i < once.length; i++) expect(chunked[i]).toBeCloseTo(once[i] ?? 0, 5);
  });

  it('AT-C01: giữ nguyên biên độ tiếng 1 kHz', () => {
    const out = runAll(new StreamingResampler(48000, 16000), sine(1000, 48000, 48000, 0.5), 480);
    expect(rms(out, 1000, 15000)).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });

  it('AT-C01: chặn tần số trên 8 kHz để không bị méo (aliasing)', () => {
    const out = runAll(new StreamingResampler(48000, 16000), sine(12000, 48000, 48000, 0.5), 480);
    expect(rms(out, 1000, 15000)).toBeLessThan(0.01);
  });

  it('cùng tần số lấy mẫu thì giữ nguyên dữ liệu', () => {
    const input = sine(440, 16000, 1600);
    const out = runAll(new StreamingResampler(16000, 16000), input, 100);
    expect(out.length).toBe(1600);
    expect(out[500]).toBeCloseTo(input[500] ?? 0, 6);
  });
});
