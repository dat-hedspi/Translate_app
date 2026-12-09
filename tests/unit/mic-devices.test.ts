import { describe, expect, it } from 'vitest';
import { isMicInput } from '@shared/audio/devices';

describe('FR-AUD-001: danh sách micro', () => {
  const dev = (kind: string, deviceId: string, label: string) => ({ kind, deviceId, label });

  it('FR-AUD-001: giữ micro thật', () => {
    expect(isMicInput(dev('audioinput', 'abc', 'Built-in Audio Analog Stereo'))).toBe(true);
    expect(isMicInput(dev('audioinput', 'x', ''))).toBe(true); // chưa cấp quyền: chưa có tên
  });

  it('FR-AUD-001: bỏ mục "default", thiết bị phát và nguồn "Monitor of …" (tiếng loa trên Linux)', () => {
    expect(isMicInput(dev('audioinput', 'default', 'Default'))).toBe(false);
    expect(isMicInput(dev('audiooutput', 'abc', 'Speakers'))).toBe(false);
    expect(isMicInput(dev('audioinput', 'm1', 'Monitor of Built-in Audio Analog Stereo'))).toBe(false);
    expect(isMicInput(dev('audioinput', 'm2', 'monitor of HDMI'))).toBe(false);
  });
});
