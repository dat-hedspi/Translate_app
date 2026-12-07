import type { CaptureMode } from '@shared/audio/types';
import { kindsForMode } from '@shared/audio/types';
import type { PermissionIssue } from '@shared/ipc-contract';

type MediaStatus = 'not-determined' | 'granted' | 'denied' | 'restricted' | 'unknown';

/** Phần của `systemPreferences` cần dùng; tách ra để test bằng bản giả. */
export interface MediaAccessProbe {
  getMediaAccessStatus(type: 'microphone' | 'screen'): MediaStatus;
  askForMediaAccess(type: 'microphone'): Promise<boolean>;
}

export interface PermissionCheckInput {
  mode: CaptureMode;
  platform: NodeJS.Platform;
  probe: MediaAccessProbe;
  linuxToolAvailable: boolean;
}

/**
 * FR-AUD-007: kiểm tra quyền trước khi thu. Trả về danh sách vấn đề; rỗng nghĩa là được thu.
 * - macOS: micro (hỏi nếu chưa quyết định), Screen Recording cho âm thanh hệ thống.
 *   Quyền "System Audio Recording" (macOS 14.2+) không có API đọc trước: renderer phát hiện khi track bị `ended`.
 * - Windows: micro theo cài đặt Privacy chung của Windows 10/11.
 * - Linux: không có quyền hệ điều hành; cần lệnh `parec`. Quyền micro do Chromium xử lý.
 */
export async function checkCapturePermissions(input: PermissionCheckInput): Promise<PermissionIssue[]> {
  const { mode, platform, probe } = input;
  const issues: PermissionIssue[] = [];

  for (const kind of kindsForMode(mode)) {
    if (kind === 'mic') {
      if (platform === 'darwin') {
        let status = probe.getMediaAccessStatus('microphone');
        if (status === 'not-determined') status = (await probe.askForMediaAccess('microphone')) ? 'granted' : 'denied';
        if (status !== 'granted') issues.push({ source: 'mic', reason: 'mic-denied' });
      } else if (platform === 'win32') {
        const status = probe.getMediaAccessStatus('microphone');
        if (status === 'denied' || status === 'restricted') issues.push({ source: 'mic', reason: 'mic-denied' });
      }
    } else {
      if (platform === 'darwin') {
        const status = probe.getMediaAccessStatus('screen');
        if (status === 'denied' || status === 'restricted') issues.push({ source: 'system', reason: 'screen-denied' });
      } else if (platform === 'linux' && !input.linuxToolAvailable) {
        issues.push({ source: 'system', reason: 'linux-tool-missing' });
      }
    }
  }
  return issues;
}
