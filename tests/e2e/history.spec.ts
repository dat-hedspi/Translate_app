import { _electron as electron, expect, test, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

type G = { api: RendererApi };

async function startMeeting(page: Page, name: string): Promise<string> {
  await page.getByRole('button', { name: 'Trước khi họp' }).click();
  await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
  await page.getByLabel('Tên cuộc họp').fill(name);
  await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
  await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
  await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
  const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
  return m?.id ?? '';
}

/**
 * AT-C13: tìm từ khóa ra đúng cuộc họp; sửa câu → "đã sửa" và memo tạo lại dùng nội dung mới;
 * không xóa được cuộc họp đang họp. Claude Code giả, Soniox giả.
 */
test('AT-C13, FR-HIS-001..012: lịch sử, tìm kiếm, sửa câu, dịch lại, memo dùng nội dung mới, xóa', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-history-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(6, 0.2)));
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

    // Cuộc họp A: họp xong, kết thúc.
    const a = await startMeeting(page, 'Họp A báo giá');
    await expect
      .poll(
        async () =>
          (await page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:list-segments', id), a)).length,
      )
      .toBe(6);
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    await expect(page.getByTestId('memo-main')).toContainText('Cuộc họp có 6 câu.');

    // Cuộc họp B: đang họp (không được xóa).
    await startMeeting(page, 'Họp B đang chạy');
    await page.getByRole('button', { name: 'Lịch sử' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lịch sử cuộc họp');
    const rows = page.getByTestId('history-row');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Họp B đang chạy'); // mới nhất trước
    await expect(rows.first()).toContainText('Đang họp');
    await expect(rows.nth(1)).toContainText('Có memo');
    await expect(page.getByRole('checkbox', { name: 'Chọn Họp B đang chạy' })).toBeDisabled(); // FR-HIS-012

    // Mở A, sửa bản dịch câu 3 và đánh dấu quan trọng.
    await page.getByRole('button', { name: 'Mở cuộc họp Họp A báo giá' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Họp A báo giá');
    await page.getByRole('button', { name: 'Sửa câu lúc 00:00' }).nth(0).waitFor();
    const edit = page.getByRole('button', { name: /^Sửa câu lúc/ });
    await edit.nth(2).click();
    await page.getByRole('textbox', { name: 'Bản dịch' }).fill('Báo giá đặc biệt cho khách.');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByText('Báo giá đặc biệt cho khách.')).toBeVisible();
    await expect(page.getByText('Đã sửa tay')).toHaveCount(1); // FR-HIS-007
    await page.getByRole('button', { name: 'Đánh dấu quan trọng' }).nth(2).click();

    // Sửa lời gốc câu 1 rồi dịch lại (FR-HIS-005).
    await edit.nth(0).click();
    await page.getByRole('textbox', { name: 'Lời gốc' }).fill('見積書を送ります。');
    await page.getByRole('button', { name: 'Lưu và dịch lại' }).click();
    await expect(page.getByText('Bản dịch lại: 見積書を送ります。')).toBeVisible();
    await expect(page.getByTestId('text-edited')).toHaveCount(1);

    // Sửa thông tin cuộc họp (FR-HIS-008).
    await page.getByRole('button', { name: 'Sửa thông tin' }).click();
    await page.getByRole('textbox', { name: 'Khách hàng' }).fill('Công ty Đông Á');
    await page.getByRole('button', { name: 'Lưu thông tin' }).click();
    await expect(page.getByTestId('detail-info')).toContainText('Công ty Đông Á');

    // Memo tạo lại dùng nội dung đã sửa (FR-MEMO-008, 010).
    await page.getByRole('tab', { name: 'Memo' }).click();
    await page.getByRole('button', { name: 'Tạo lại', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo lại memo' }).click();
    await expect(page.getByTestId('memo-main')).toContainText('Chốt: Báo giá đặc biệt cho khách.');

    // Tìm kiếm (FR-HIS-002, 003).
    await page.getByRole('button', { name: 'Về danh sách' }).click();
    await page.getByLabel('Từ khóa trong nội dung').fill('dac biet');
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('Họp A báo giá');
    await page.getByLabel('Từ khóa trong nội dung').fill('');
    await page.getByRole('textbox', { name: 'Khách hàng' }).fill('dong a');
    await expect(rows).toHaveCount(1);
    await page.getByRole('textbox', { name: 'Khách hàng' }).fill('không có ai');
    await expect(page.getByTestId('history-empty')).toHaveText('Không tìm thấy cuộc họp phù hợp.');
    await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
    await expect(rows).toHaveCount(2);

    // Xóa (FR-HIS-010): chọn tất cả chỉ chọn được A; xác nhận rồi mới xóa.
    await page.getByRole('checkbox', { name: 'Chọn tất cả' }).check();
    await page.getByRole('button', { name: 'Xóa (1)' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Xóa vĩnh viễn 1 cuộc họp');
    await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
    await expect(page.getByTestId('history-notice')).toContainText('Đã xóa 1 cuộc họp.');
    await expect(rows).toHaveCount(1);
    expect(await page.evaluate((id) => (globalThis as unknown as G).api.invoke('history:get', id), a)).toBeNull();
  } finally {
    // Cuộc họp B còn Đang họp: kết thúc trước, nếu không app hỏi "Kết thúc cuộc họp?" khi đóng cửa sổ (FR-MEET-018).
    const page = await app.firstWindow();
    await page
      .evaluate(async () => {
        const g = globalThis as unknown as G;
        const m = await g.api.invoke('meeting:get-unfinished');
        if (m) await g.api.invoke('meeting:end', m.id);
      })
      .catch(() => undefined);
    await closeApp(app);
    removeDir(dir);
  }
});
