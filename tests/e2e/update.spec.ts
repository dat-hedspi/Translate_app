import { _electron as electron, expect, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { closeApp, removeDir } from './helpers';

/** AT-C16 (phần tự động, bộ cập nhật giả): báo bản mới, tải, sẵn sàng khởi động lại để cài. */
test('AT-C16, FR-SYS-002, 003: có bản mới → dải thông báo; Cài đặt → tải → khởi động lại và cập nhật', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-update-'));
  const args = [resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'ready',
      TRANSLATE_APP_FAKE_UPDATE: 'available',
    },
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByTestId('update-banner')).toContainText('Có phiên bản mới 0.1.1.');
    await page.getByTestId('update-banner').getByRole('button', { name: 'Xem trong Cài đặt' }).click();
    await expect(page.getByTestId('update-status')).toContainText('Có phiên bản mới 0.1.1.');
    await expect(page.getByRole('heading', { name: 'Phiên bản và cập nhật' })).toBeVisible();
    await page
      .getByRole('button', { name: process.platform === 'darwin' ? 'Mở trang tải bản mới' : 'Tải bản cập nhật' })
      .click();
    if (process.platform !== 'darwin') {
      await expect(page.getByTestId('update-status')).toContainText('Đã tải xong bản 0.1.1');
      await page.getByRole('button', { name: 'Khởi động lại và cập nhật' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Xóa toàn bộ dữ liệu' })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa toàn bộ dữ liệu' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Không khôi phục được');
    await page.getByRole('button', { name: 'Hủy' }).click();
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
