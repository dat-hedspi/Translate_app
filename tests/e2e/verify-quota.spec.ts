import { _electron as electron, expect, test } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

type G = { api: RendererApi };

test('AT-C19, FR-TRN-021: hết hạn mức gói Claude → báo một lần, cuộc họp vẫn chạy với bản dịch máy', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-quota-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(20, 0.05)));
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'ready',
      TRANSLATE_APP_FAKE_VERIFY: 'quota',
      TRANSLATE_APP_FAKE_STT: join(dir, 'fake-stt.json'),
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

    await expect(page.getByTestId('verify-error')).toContainText('gói Claude đã hết hạn mức');
    await expect(page.getByTestId('verify-error')).toHaveCount(1);
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
    await expect(page.getByTestId('verify-status').last()).toHaveText('Dịch máy, chưa kiểm tra');

    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    // FR-MEMO-001: kết thúc họp → sang màn memo.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
    await page.getByRole('button', { name: 'Về trang chính' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
