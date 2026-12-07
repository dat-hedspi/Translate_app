import { describe, expect, it } from 'vitest';
import { floatToInt16, levelFromInt16 } from '../../src/shared/audio/pcm';
import { encodeWav } from '../../src/shared/audio/wav';

describe('PCM', () => {
  it('chuyển float sang int16 có kẹp biên', () => {
    expect([...floatToInt16(new Float32Array([0, 1, -1, 2, -2, 0.5]))]).toEqual([
      0, 32767, -32768, 32767, -32768, 16384,
    ]);
  });

  it('FR-AUD-004: im lặng có mức 0, tiếng to có mức gần 1', () => {
    expect(levelFromInt16(new Int16Array(1600))).toBe(0);
    const loud = new Int16Array(1600).map((_, i) => (i % 2 ? 30000 : -30000));
    expect(levelFromInt16(loud)).toBeGreaterThan(0.95);
  });
});

describe('WAV', () => {
  it('AT-C01: header WAV đúng chuẩn PCM 16 kHz mono 16-bit', () => {
    const samples = new Int16Array([1, -1, 32767]);
    const wav = encodeWav(samples, 16000);
    const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
    const text = (o: number) => String.fromCharCode(...wav.subarray(o, o + 4));
    expect(wav.byteLength).toBe(44 + 6);
    expect(text(0)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + 6);
    expect(text(8)).toBe('WAVE');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16000);
    expect(view.getUint32(28, true)).toBe(32000); // byte rate
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(36)).toBe('data');
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(48, true)).toBe(32767);
  });
});
