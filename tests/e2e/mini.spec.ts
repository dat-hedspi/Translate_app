import { _electron as electron, expect, test } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

type G = { api: RendererApi };

/**
 * AT-C11 (phần tự động): bật cửa sổ nhỏ → cửa sổ luôn nổi, hiện bản dịch 3 câu gần nhất; tắt → về cửa sổ lớn,
 * cuộc họp không gián đoạn. Phần nổi trên Zoom / Teams toàn màn hình phải test tay trên từng hệ điều hành.
 */
test('AT-C11, FR-DSP-011, 012: cửa sổ nhỏ luôn nổi, bật / tắt không gián đoạn cuộc họp', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-mini-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(30, 0.4)));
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
    },
  });
  try {
    const page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByLabel('Tên cuộc họp').fill('Họp cửa sổ nhỏ');
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    const id = m?.id ?? '';
    const count = async () =>
      (await page.evaluate((mid) => (globalThis as unknown as G).api.invoke('meeting:list-segments', mid), id)).length;
    await expect.poll(count).toBeGreaterThanOrEqual(5);

    const [mini] = await Promise.all([
      app.waitForEvent('window'),
      page.getByRole('button', { name: 'Cửa sổ nhỏ' }).click(),
    ]);
    await expect(mini.getByTestId('mini-state')).toHaveText('Đang họp');
    await expect(mini.getByTestId('mini-lines').locator('li')).not.toHaveCount(0);
    await expect.poll(async () => mini.getByTestId('mini-lines').locator('li').count()).toBeLessThanOrEqual(4);
    await expect(mini.getByTestId('mini-lines')).toContainText('Câu dịch');
    const onTop = await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().map((w) => ({ top: w.isAlwaysOnTop(), frame: w.getBounds().width })),
    );
    expect(onTop.filter((w) => w.top)).toHaveLength(1);
    await expect(page.getByRole('button', { name: 'Cửa sổ nhỏ' })).toHaveAttribute('aria-pressed', 'true');

    const before = await count();
    await mini.getByRole('button', { name: 'Mở lại cửa sổ lớn' }).click();
    await expect
      .poll(async () => await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length))
      .toBe(1);
    await expect(page.getByRole('button', { name: 'Cửa sổ nhỏ' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp'); // FR-DSP-012: không gián đoạn
    await expect.poll(count).toBeGreaterThan(before);

    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
