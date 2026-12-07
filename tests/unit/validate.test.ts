import { describe, expect, it } from 'vitest';
import { clampRecordSeconds, isCaptureMode, toPcmFrame } from '../../src/main/audio/validate';

describe('kiểm tra tham số IPC âm thanh', () => {
  it('chỉ nhận chế độ thu hợp lệ', () => {
    expect(isCaptureMode('both')).toBe(true);
    expect(isCaptureMode('all')).toBe(false);
  });

  it('khung PCM phải là ArrayBuffer có số byte chẵn và không quá lớn', () => {
    expect(toPcmFrame(new ArrayBuffer(3200))?.length).toBe(1600);
    expect(toPcmFrame(new ArrayBuffer(3))).toBeNull();
    expect(toPcmFrame(new ArrayBuffer(64000))).toBeNull();
    expect(toPcmFrame('abc')).toBeNull();
  });

  it('giới hạn thời gian ghi thử trong 0,1–60 giây', () => {
    expect(clampRecordSeconds({ seconds: 10 })).toBe(10);
    expect(clampRecordSeconds({ seconds: 999 })).toBe(60);
    expect(clampRecordSeconds({})).toBe(10);
  });
});
