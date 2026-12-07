import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { resolve } from 'node:path';

let app: ElectronApplication;

test.beforeAll(async () => {
  // Chạy từ thư mục gốc để Electron đọc package.json (main = out/main/index.js, version).
  const args = [resolve(__dirname, '../..')];
  // Trên CI Linux, sandbox của Chromium cần quyền SUID mà runner không có.
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  app = await electron.launch({ args });
});

test.afterAll(async () => {
  await app.close();
});

test('FR-SYS-008: cửa sổ chính có tiêu đề tiếng Việt và gọi được kênh IPC mẫu', async () => {
  const page = await app.firstWindow();
  await expect(page).toHaveTitle('Dịch họp realtime');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dịch họp realtime');
  await expect(page.getByTestId('app-version')).toHaveText('0.1.0');
});
