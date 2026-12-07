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

describe('đọc WAV', () => {
  it('đọc lại đúng file do encodeWav tạo', async () => {
    const { decodeWav } = await import('../../src/shared/audio/wav');
    const samples = new Int16Array([0, 1000, -1000, 32767]);
    const decoded = decodeWav(encodeWav(samples, 16000));
    expect(decoded.sampleRate).toBe(16000);
    expect(Array.from(decoded.channels[0] ?? [])).toEqual([0, 1000 / 32768, -1000 / 32768, 32767 / 32768]);
  });

  it('đọc WAV stereo 16-bit và bỏ qua chunk lạ', async () => {
    const { decodeWav } = await import('../../src/shared/audio/wav');
    const mono = encodeWav(new Int16Array([100, 200]), 48000);
    // Dựng stereo: chỉnh header thành 2 kênh, chèn chunk "LIST" trước "data".
    const data = new Uint8Array([100, 0, 200, 0, 44, 1, 88, 2]); // L=100,R=200,L=300,R=600
    const list = new Uint8Array([76, 73, 83, 84, 2, 0, 0, 0, 0, 0]);
    const out = new Uint8Array(36 + list.length + 8 + data.length);
    out.set(mono.subarray(0, 36));
    const v = new DataView(out.buffer);
    v.setUint32(4, out.length - 8, true);
    v.setUint16(22, 2, true);
    v.setUint32(28, 48000 * 4, true);
    v.setUint16(32, 4, true);
    out.set(list, 36);
    out.set([100, 97, 116, 97], 36 + list.length);
    v.setUint32(40 + list.length, data.length, true);
    out.set(data, 44 + list.length);
    const decoded = decodeWav(out);
    expect(decoded.channels).toHaveLength(2);
    expect(Math.round((decoded.channels[1]?.[1] ?? 0) * 32768)).toBe(600);
  });

  it('báo lỗi khi không phải WAV PCM', async () => {
    const { decodeWav } = await import('../../src/shared/audio/wav');
    expect(() => decodeWav(new Uint8Array(10))).toThrow();
  });
});
