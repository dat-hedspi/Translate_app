import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * AT-C05. E2E dùng FakeSonioxKeyChecker (key có chữ "valid" là hợp lệ) và Claude Code giả
 * (`TRANSLATE_APP_FAKE_CLAUDE`), không gọi Soniox, không chạy `claude` thật.
 */
async function launch(fakeClaude: 'ready' | 'missing'): Promise<{ app: ElectronApplication; page: Page; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-setup-'));
  const args = [resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: dir,
      TRANSLATE_APP_FAKE_CLAUDE: fakeClaude,
    },
  });
  return { app, page: await app.firstWindow(), dir };
}

const startButton = (page: Page) => page.getByRole('button', { name: 'Bắt đầu cuộc họp' });

test.describe.serial('AT-C05: không có Claude Code', () => {
  let app: ElectronApplication;
  let page: Page;
  let dir: string;

  test.beforeAll(async () => {
    ({ app, page, dir } = await launch('missing'));
  });
  test.afterAll(async () => {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  });

  test('FR-CFG-005: chưa có key Soniox thì nút Bắt đầu bị chặn kèm hướng dẫn', async () => {
    await expect(page.getByTestId('status-soniox')).toHaveText('Chưa có key');
    await expect(startButton(page)).toBeDisabled();
    await expect(page.getByTestId('start-message')).toContainText('Cần key Soniox để bắt đầu họp');
  });

  test('FR-CFG-007: báo Claude Code chưa cài, có hướng dẫn và nhắc tắt quyền dùng dữ liệu', async () => {
    await expect(page.getByTestId('status-claude')).toHaveText('Chưa cài');
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cài đặt');
    await expect(page.getByTestId('settings-claude-status')).toHaveText('Chưa cài');
    await expect(page.getByRole('link', { name: 'Hướng dẫn cài Claude Code' })).toBeVisible();
    await expect(page.getByTestId('claude-privacy')).toContainText('Tắt quyền dùng dữ liệu để huấn luyện');
  });

  test('FR-CFG-002: key bị từ chối thì báo lý do và không lưu', async () => {
    await page.getByLabel('Key Soniox').fill('wrong-key-1234');
    await page.getByRole('button', { name: 'Kiểm tra và lưu' }).click();
    await expect(page.getByTestId('soniox-notice')).toContainText('Soniox từ chối key này');
    await expect(page.getByTestId('soniox-notice')).toContainText('401');
    await expect(page.getByTestId('soniox-masked')).toHaveCount(0);
  });

  test('FR-CFG-001, 003, 005: key hợp lệ được lưu, chỉ hiện 4 ký tự cuối; thiếu Claude Code vẫn bắt đầu được', async () => {
    await page.getByLabel('Key Soniox').fill('valid-e2e-key-WXYZ');
    await page.getByRole('button', { name: 'Kiểm tra và lưu' }).click();
    await expect(page.getByTestId('soniox-notice')).toHaveText('Key hợp lệ, đã lưu.');
    await expect(page.getByTestId('soniox-masked')).toHaveText('••••••••WXYZ');
    await expect(page.getByLabel('Thay bằng key mới')).toHaveValue('');
    await expect(page.locator('body')).not.toContainText('valid-e2e-key');

    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await expect(startButton(page)).toBeEnabled();
    await expect(page.getByTestId('start-message')).toContainText('không được Claude kiểm tra lại');
    await expect(page.getByTestId('status-claude')).toHaveText('Chưa cài');
  });

  test('FR-CFG-004: xóa key thì lại bị chặn bắt đầu họp', async () => {
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Xóa key' }).click();
    await page.getByRole('button', { name: 'Xóa', exact: true }).click();
    await expect(page.getByTestId('soniox-masked')).toHaveCount(0);
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await expect(startButton(page)).toBeDisabled();
  });
});

test.describe('AT-C05: có Claude Code', () => {
  test('FR-CFG-007: Claude Code sẵn sàng, có key thì báo đã sẵn sàng', async () => {
    const { app, page, dir } = await launch('ready');
    try {
      await expect(page.getByTestId('status-claude')).toHaveText('Sẵn sàng · bản 2.1.333');
      await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
      await page.getByLabel('Key Soniox').fill('valid-key-ABCD');
      await page.getByRole('button', { name: 'Kiểm tra và lưu' }).click();
      await expect(page.getByTestId('soniox-masked')).toHaveText('••••••••ABCD');
      await page.getByRole('button', { name: 'Trước khi họp' }).click();
      await expect(page.getByTestId('start-message')).toHaveText('Đã sẵn sàng.');
      await expect(startButton(page)).toBeEnabled();
    } finally {
      await app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
