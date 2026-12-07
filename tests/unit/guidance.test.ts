import { describe, expect, it } from 'vitest';
import { guidanceKey } from '../../src/renderer/audio/guidance';
import { t } from '../../src/renderer/i18n';
import type { PermissionReason } from '../../src/shared/ipc-contract';

const reasons: PermissionReason[] = [
  'mic-denied',
  'screen-denied',
  'system-audio-denied',
  'linux-tool-missing',
  'capture-failed',
];

describe('FR-AUD-007: hướng dẫn cấp quyền', () => {
  it('mọi lý do trên mọi hệ điều hành đều có hướng dẫn tiếng Việt', () => {
    for (const platform of ['darwin', 'win32', 'linux']) {
      for (const reason of reasons) {
        const key = guidanceKey(reason, platform);
        expect(t(key)).not.toBe(key);
      }
    }
  });

  it('macOS từ chối micro thì chỉ đường tới Quyền riêng tư & Bảo mật', () => {
    expect(t(guidanceKey('mic-denied', 'darwin'))).toContain('Quyền riêng tư & Bảo mật');
  });

  it('Linux thiếu parec thì chỉ lệnh cài', () => {
    expect(t(guidanceKey('linux-tool-missing', 'linux'))).toContain('sudo apt install pulseaudio-utils');
  });
});
