import { _electron as electron, expect, test } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

type G = { api: RendererApi };

/** AT-C09 (giao diện): Soniox giả không kết nối được; micro giả bị "rút" qua kênh báo lỗi của renderer. */
test('AT-C09, FR-TRN-012, 014, FR-AUD-006: mất mạng vẫn Đang họp + cảnh báo; mất micro → Gián đoạn, mở ô chọn micro', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-offline-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(5, 0.2)));
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'ready',
      TRANSLATE_APP_FAKE_STT: join(dir, 'fake-stt.json'),
      TRANSLATE_APP_FAKE_STT_OFFLINE: '1',
    },
  });
  try {
    const page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();

    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
    await expect(page.getByTestId('connection')).toContainText('Mất kết nối tới Soniox. App vẫn thu âm');
    await expect(page.getByTestId('meeting-error')).toHaveCount(0);

    // FR-AUD-006: renderer báo micro bị rút.
    await page.evaluate(() => (globalThis as unknown as G).api.send('audio:renderer-error', 'mic', 'device-lost'));
    await expect(page.getByTestId('meeting-state')).toHaveText('Gián đoạn');
    await expect(page.getByTestId('meeting-error')).toContainText('Chọn nguồn âm hoặc micro khác');
    await expect(page.getByLabel('Thiết bị micro')).toBeVisible();
    await page.getByRole('button', { name: 'Hủy' }).click();
    await expect(page.getByLabel('Thiết bị micro')).toHaveCount(0);

    // FR-TRN-016: kết thúc khi còn âm thanh tạm → memo chờ dịch bù.
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    await expect(page.getByTestId('memo-generating')).toBeVisible();
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
