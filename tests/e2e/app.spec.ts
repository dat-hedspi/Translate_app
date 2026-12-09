import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RecordingFile, RendererApi } from '../../src/shared/ipc-contract';
import { closeApp, removeDir } from './helpers';

let app: ElectronApplication;
let page: Page;
let userData: string;

test.beforeAll(async () => {
  userData = mkdtempSync(join(tmpdir(), 'translate-app-e2e-'));
  // Chạy từ thư mục gốc để Electron đọc package.json (main = out/main/index.js, version).
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  // Trên CI Linux, sandbox của Chromium cần quyền SUID mà runner không có.
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  app = await electron.launch({
    args,
    env: { ...process.env, TRANSLATE_APP_E2E: '1', TRANSLATE_APP_USER_DATA: userData },
  });
  page = await app.firstWindow();
});

test.afterAll(async () => {
  await closeApp(app);
  removeDir(userData);
});

test('FR-SYS-008: cửa sổ chính có tiêu đề tiếng Việt và gọi được kênh IPC mẫu', async () => {
  await expect(page).toHaveTitle('Dịch họp');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
  await expect(page.getByTestId('app-version-line')).toContainText(
    (JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { version: string }).version,
  );
});

test('AT-C04 / NFR-SEC-001: khởi động tạo CSDL mã hóa và file khóa đã bọc', async () => {
  const dbFile = join(userData, 'data', 'app.db');
  await expect.poll(() => existsSync(dbFile), { timeout: 10_000 }).toBe(true);
  expect(existsSync(join(userData, 'data', 'db.key'))).toBe(true);
  expect(readFileSync(dbFile).subarray(0, 15).toString('latin1')).not.toBe('SQLite format 3');
});

test('AT-C01 / FR-AUD-001, 004: thu micro, thấy mức âm và ghi được WAV 16 kHz mono', async () => {
  await page.getByRole('button', { name: 'Kiểm tra thiết bị' }).click();
  await page.getByRole('button', { name: 'Ghi âm mẫu ra file WAV (công cụ tạm cho C03)' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kiểm tra thu âm');
  await page.getByRole('radio', { name: 'Micro', exact: true }).check();
  // Ghi lại mức âm cao nhất nhận từ main (micro giả của Chromium phát bíp ngắn xen khoảng im lặng).
  await page.evaluate(() => {
    const g = globalThis as unknown as { api: RendererApi; __peak: number };
    g.__peak = 0;
    g.api.on('audio:level', ({ level }) => {
      g.__peak = Math.max(g.__peak, level);
    });
  });
  await page.getByRole('button', { name: 'Bắt đầu thu' }).click();
  await expect(page.getByRole('button', { name: 'Dừng' })).toBeVisible();
  await expect(page.getByTestId('level-mic')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (globalThis as unknown as { __peak: number }).__peak), { timeout: 15_000 })
    .toBeGreaterThan(0.3);

  const files = await page.evaluate(() =>
    (globalThis as unknown as { api: RendererApi }).api.invoke('audio:record', { seconds: 1 }),
  );
  expect(files.map((f: RecordingFile) => f.kind)).toEqual(['mic']);
  const file = files[0];
  if (!file) throw new Error('Không có file ghi');
  expect(file.path.startsWith(userData)).toBe(true);
  expect(file.seconds).toBeCloseTo(1, 1);
  // 44 byte header + 1 giây × 16000 mẫu × 2 byte.
  expect(statSync(file.path).size).toBe(44 + 16000 * 2);

  await page.getByRole('button', { name: 'Dừng' }).click();
  await expect(page.getByRole('button', { name: 'Bắt đầu thu' })).toBeVisible();
});
