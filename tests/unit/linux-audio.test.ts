import { describe, expect, it } from 'vitest';
import { PcmChunker } from '../../src/main/audio/pcm-chunker';
import { parsePactlVolumePercent } from '../../src/main/audio/linux-monitor-volume';

describe('PcmChunker', () => {
  it('ghép byte lẻ từ stdout thành khung Int16 đủ 1600 mẫu', () => {
    const frames: Int16Array[] = [];
    const chunker = new PcmChunker(1600, (f) => frames.push(f));
    const bytes = new Uint8Array(3200 * 2 + 3);
    new DataView(bytes.buffer).setInt16(0, 1234, true);
    new DataView(bytes.buffer).setInt16(3200, -42, true);
    chunker.push(bytes.subarray(0, 1001));
    chunker.push(bytes.subarray(1001));
    expect(frames).toHaveLength(2);
    expect(frames[0]?.length).toBe(1600);
    expect(frames[0]?.[0]).toBe(1234);
    expect(frames[1]?.[0]).toBe(-42);
    const rest = chunker.flush();
    expect(rest?.length).toBe(1); // 3 byte dư → 1 mẫu, bỏ byte lẻ
  });
});

describe('Âm lượng nguồn monitor (Linux)', () => {
  it('đọc phần trăm từ pactl get-source-volume', () => {
    const out = 'Volume: front-left: 5140 /   8% / -66,33 dB,   front-right: 5140 /   8% / -66,33 dB\n';
    expect(parsePactlVolumePercent(out)).toBe(8);
  });

  it('lấy kênh nhỏ nhất khi hai kênh lệch nhau', () => {
    expect(
      parsePactlVolumePercent('Volume: front-left: 65536 / 100% / 0,00 dB,   front-right: 32768 /  50% / -18,06 dB'),
    ).toBe(50);
  });

  it('trả null khi không đọc được', () => {
    expect(parsePactlVolumePercent('Connection failure')).toBeNull();
  });
});
