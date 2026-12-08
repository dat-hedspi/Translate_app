import { _electron as electron, expect, test } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

type G = { api: RendererApi };

/** AT-C14 (E2E): xuất Word từ màn chi tiết; hộp chọn nơi lưu được thay bằng thư mục `TRANSLATE_APP_EXPORT_DIR`. */
test('AT-C14, FR-EXP-001..007: chưa có memo → báo; xuất bản ghi ra .docx; không ghi được → chọn nơi khác', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-export-'));
  const out = join(dir, 'out');
  mkdirSync(out);
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(4, 0.2)));
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'missing',
      TRANSLATE_APP_FAKE_STT: join(dir, 'fake-stt.json'),
      TRANSLATE_APP_EXPORT_DIR: out,
    },
  });
  try {
    const page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByLabel('Tên cuộc họp').fill('Họp xuất Word');
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    const id = m?.id ?? '';
    await expect
      .poll(
        async () =>
          (await page.evaluate((mid) => (globalThis as unknown as G).api.invoke('meeting:list-segments', mid), id))
            .length,
      )
      .toBe(4);
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    await expect(page.getByTestId('memo-error')).toBeVisible(); // không có Claude Code → chưa có memo

    await page.getByRole('button', { name: 'Lịch sử' }).click();
    await page.getByRole('button', { name: 'Mở cuộc họp Họp xuất Word' }).click();
    await page.getByRole('button', { name: 'Xuất Word' }).click();
    await page.getByRole('button', { name: 'Chọn nơi lưu và xuất' }).click();
    await expect(page.getByTestId('export-result')).toContainText('chưa có memo'); // FR-EXP-005

    await page.getByRole('checkbox', { name: 'Memo' }).uncheck();
    await page.getByRole('button', { name: 'Chọn nơi lưu và xuất' }).click();
    await expect(page.getByTestId('export-result')).toContainText('Đã xuất file Họp xuất Word');
    const day = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const file = join(out, `Họp xuất Word ${day.getFullYear()}-${p2(day.getMonth() + 1)}-${p2(day.getDate())}.docx`);
    expect(existsSync(file)).toBe(true);

    // FR-EXP-006: không ghi được file → báo, nút đổi thành "Chọn nơi khác". Giả lập bằng một thư mục trùng tên file
    // (chmod không chặn ghi trên Windows).
    rmSync(file);
    mkdirSync(file);
    await page.getByRole('button', { name: 'Chọn nơi lưu và xuất' }).click();
    await expect(page.getByTestId('export-result')).toContainText('Không lưu được file');
    await expect(page.getByRole('button', { name: 'Chọn nơi khác' })).toBeVisible();
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
