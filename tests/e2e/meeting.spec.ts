import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { closeApp, removeDir } from './helpers';

/** AT-C06. Kiểm tra key và Claude Code dùng bản giả (xem main/index.ts, chế độ E2E). */
let app: ElectronApplication;
let page: Page;
let dir: string;

type G = { api: RendererApi };

test.describe.serial('AT-C06: tạo cuộc họp', () => {
  test.beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-meeting-'));
    const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
    if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
    app = await electron.launch({
      args,
      env: { ...process.env, TRANSLATE_APP_E2E: '1', TRANSLATE_APP_USER_DATA: dir, TRANSLATE_APP_FAKE_CLAUDE: 'ready' },
    });
    page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
  });
  test.afterAll(async () => {
    await closeApp(app);
    removeDir(dir);
  });

  test('FR-MEET-001, 006: mở màn tạo họp, tên mặc định theo ngày giờ, lần đầu Nhật → Việt', async () => {
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cuộc họp mới');
    await expect(page.getByLabel('Tên cuộc họp')).toHaveValue(/^Họp \d/);
    await expect(
      page.getByRole('group', { name: 'Khách nói' }).getByRole('radio', { name: /Tiếng Nhật/ }),
    ).toBeChecked();
    await expect(
      page.getByRole('group', { name: 'Dịch sang' }).getByRole('radio', { name: /Tiếng Việt/ }),
    ).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Micro', exact: true })).toBeChecked();
    await expect(page.getByLabel('Thiết bị micro')).toBeVisible();
  });

  test('FR-MEET-004: nguồn trùng đích thì báo và không cho bắt đầu', async () => {
    await page
      .getByRole('group', { name: 'Dịch sang' })
      .getByRole('radio', { name: /Tiếng Nhật/ })
      .check();
    await expect(page.getByTestId('same-lang-error')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bắt đầu cuộc họp' })).toBeDisabled();
    await page.getByRole('button', { name: 'Đổi chiều' }).click(); // vẫn trùng
    await page
      .getByRole('group', { name: 'Khách nói' })
      .getByRole('radio', { name: /Tiếng Anh/ })
      .check();
    await expect(page.getByTestId('same-lang-error')).toHaveCount(0);
  });

  test('FR-MEET-007: hủy ở hộp nhắc thì không bắt đầu', async () => {
    await page.getByLabel('Tên cuộc họp').fill('Họp thử E2E');
    await page.getByRole('radio', { name: 'Cả hai' }).check();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    const dialog = page.getByRole('dialog', { name: 'Thông báo cho mọi người trước khi bắt đầu' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Quay lại' }).click();
    await expect(dialog).toBeHidden();
    expect(await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'))).toBeNull();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cuộc họp mới');
  });

  test('FR-MEET-007, 008: xác nhận thì cuộc họp bắt đầu', async () => {
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Họp thử E2E');
    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    expect(m).toMatchObject({ name: 'Họp thử E2E', sourceLang: 'en-US', targetLang: 'ja-JP', audioMode: 'both' });
  });

  test('FR-MEET-017: đang có cuộc họp chưa kết thúc thì không tạo được cuộc họp khác', async () => {
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await expect(page.getByRole('button', { name: 'Bắt đầu cuộc họp' })).toHaveCount(0);
    await expect(page.getByTestId('start-message')).toContainText('Đang có cuộc họp chưa kết thúc');
    const r = await page.evaluate(() =>
      (globalThis as unknown as G).api.invoke('meeting:create', {
        name: 'Họp 2',
        customer: '',
        participants: '',
        topic: '',
        sourceLang: 'ja-JP',
        targetLang: 'vi-VN',
        audioMode: 'mic',
        micDeviceId: null,
        glossaryIds: [],
      }),
    );
    expect(r).toEqual({ ok: false, reason: 'meeting-in-progress' });
    await page.getByRole('button', { name: 'Mở cuộc họp đang dở' }).click();
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click(); // FR-MEET-014: xác nhận
    // FR-MEMO-001: kết thúc họp → sang màn memo.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
    await page.getByRole('button', { name: 'Về trang chính' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
    await expect(page.getByRole('button', { name: 'Bắt đầu cuộc họp' })).toBeEnabled();
  });

  test('FR-MEET-006: lần sau điền sẵn lựa chọn lần trước', async () => {
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await expect(
      page.getByRole('group', { name: 'Khách nói' }).getByRole('radio', { name: /Tiếng Anh/ }),
    ).toBeChecked();
    await expect(
      page.getByRole('group', { name: 'Dịch sang' }).getByRole('radio', { name: /Tiếng Nhật/ }),
    ).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Cả hai' })).toBeChecked();
    await page.getByRole('button', { name: 'Hủy' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
  });
});
