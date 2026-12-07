import type { PermissionReason } from '@shared/ipc-contract';
import type { MessageKey } from '../i18n';

type Os = 'mac' | 'win' | 'linux';

function osOf(platform: string): Os {
  if (platform === 'darwin') return 'mac';
  if (platform === 'win32') return 'win';
  return 'linux';
}

/** FR-AUD-007: hướng dẫn cấp quyền theo lý do và hệ điều hành. */
export function guidanceKey(reason: PermissionReason, platform: string): MessageKey {
  const os = osOf(platform);
  switch (reason) {
    case 'mic-denied':
      return `guide.micDenied.${os}`;
    case 'screen-denied':
      return os === 'mac' ? 'guide.screenDenied.mac' : 'guide.captureFailed';
    case 'system-audio-denied':
      return os === 'mac' ? 'guide.systemAudioDenied.mac' : 'guide.captureFailed';
    case 'linux-tool-missing':
      return 'guide.linuxToolMissing';
    case 'capture-failed':
      return 'guide.captureFailed';
  }
}
