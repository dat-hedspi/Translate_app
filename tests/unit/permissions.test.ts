import { describe, expect, it } from 'vitest';
import { checkCapturePermissions, type MediaAccessProbe } from '../../src/main/audio/permissions';

const granted: MediaAccessProbe = { getMediaAccessStatus: () => 'granted', askForMediaAccess: async () => true };

describe('FR-AUD-007: kiểm tra quyền trước khi thu', () => {
  it('macOS: chưa cấp quyền micro thì hỏi, người dùng từ chối thì báo lỗi', async () => {
    const probe: MediaAccessProbe = {
      getMediaAccessStatus: () => 'not-determined',
      askForMediaAccess: async () => false,
    };
    const issues = await checkCapturePermissions({ mode: 'mic', platform: 'darwin', probe, linuxToolAvailable: true });
    expect(issues).toEqual([{ source: 'mic', reason: 'mic-denied' }]);
  });

  it('macOS: thu âm thanh hệ thống cần quyền Screen Recording', async () => {
    const probe: MediaAccessProbe = {
      getMediaAccessStatus: (t) => (t === 'screen' ? 'denied' : 'granted'),
      askForMediaAccess: async () => true,
    };
    const issues = await checkCapturePermissions({ mode: 'both', platform: 'darwin', probe, linuxToolAvailable: true });
    expect(issues).toEqual([{ source: 'system', reason: 'screen-denied' }]);
  });

  it('Windows: micro bị tắt trong Privacy thì báo lỗi, không hỏi lại', async () => {
    let asked = false;
    const probe: MediaAccessProbe = {
      getMediaAccessStatus: () => 'denied',
      askForMediaAccess: async () => {
        asked = true;
        return true;
      },
    };
    const issues = await checkCapturePermissions({ mode: 'mic', platform: 'win32', probe, linuxToolAvailable: true });
    expect(issues).toEqual([{ source: 'mic', reason: 'mic-denied' }]);
    expect(asked).toBe(false);
  });

  it('Linux: thiếu parec/pw-record thì báo cần cài công cụ', async () => {
    const issues = await checkCapturePermissions({
      mode: 'system',
      platform: 'linux',
      probe: granted,
      linuxToolAvailable: false,
    });
    expect(issues).toEqual([{ source: 'system', reason: 'linux-tool-missing' }]);
  });

  it('đủ quyền thì không có lỗi', async () => {
    for (const platform of ['darwin', 'win32', 'linux'] as const) {
      const issues = await checkCapturePermissions({
        mode: 'both',
        platform,
        probe: granted,
        linuxToolAvailable: true,
      });
      expect(issues).toEqual([]);
    }
  });
});
