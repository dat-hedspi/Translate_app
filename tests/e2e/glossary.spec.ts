import { _electron as electron, expect, test } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ExcelJS from 'exceljs';
import { HEADERS, SHEET } from '../../src/main/glossary/glossary-excel';
import { closeApp, removeDir } from './helpers';

/** AT-C10 (E2E): quản lý bộ / thuật ngữ, nhập Excel có dòng lỗi, xuất Excel, thêm từ đoạn bôi đen. */
test('AT-C10, FR-GLO-001..005, 009..013: từ điển thuật ngữ', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-glossary-'));
  const out = join(dir, 'out');
  mkdirSync(out);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET);
  ws.addRow([...HEADERS]);
  ws.addRow(['見積', 'ja', 'báo giá', 'quotation', '']);
  ws.addRow(['', 'ja', 'x', '', '']);
  ws.addRow(['検収', 'xx', 'nghiệm thu', '', '']);
  ws.addRow(['Go-live', 'en', '', '', '']);
  ws.addRow(['納期', 'ja', 'hạn giao hàng', '', '']);
  const importFile = join(dir, 'in.xlsx');
  writeFileSync(importFile, Buffer.from(await wb.xlsx.writeBuffer()));

  const args = [resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'ready',
      TRANSLATE_APP_EXPORT_DIR: out,
      TRANSLATE_APP_IMPORT_FILE: importFile,
    },
  });
  try {
    const page = await app.firstWindow();
    await page.getByRole('button', { name: 'Từ điển' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Từ điển thuật ngữ');

    // FR-GLO-001: tạo bộ, tên trùng bị từ chối.
    await page.getByPlaceholder('Tên bộ mới').fill('Dự án ABC');
    await page.getByRole('button', { name: 'Tạo bộ' }).click();
    await expect(page.getByRole('heading', { name: 'Dự án ABC' })).toBeVisible();
    await page.getByPlaceholder('Tên bộ mới').fill('du an abc');
    await page.getByRole('button', { name: 'Tạo bộ' }).click();
    await expect(page.getByText('Đã có bộ từ điển tên này.')).toBeVisible();

    // FR-GLO-003, 005: thêm thuật ngữ; trùng thì báo.
    await page.getByRole('button', { name: 'Thêm thuật ngữ' }).click();
    await page.getByLabel('Thuật ngữ gốc').fill('予算');
    await page.getByLabel('Tiếng Việt').fill('ngân sách');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByTestId('term-table')).toContainText('ngân sách');
    await page.getByRole('button', { name: 'Thêm thuật ngữ' }).click();
    await page.getByLabel('Thuật ngữ gốc').fill('予算');
    await page.getByLabel('Tiếng Anh').fill('budget');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('đã có trong bộ');
    await page.getByRole('button', { name: 'Hủy' }).click();

    // FR-GLO-010, 011: nhập Excel có 3 dòng lỗi.
    await page.getByRole('button', { name: 'Nhập Excel' }).click();
    const notice = page.getByTestId('glossary-notice');
    await expect(notice).toContainText('Đã nhập 2 thuật ngữ. 3 dòng bị bỏ qua:');
    await expect(notice).toContainText('Dòng 3: thiếu thuật ngữ gốc');
    await expect(notice).toContainText('Dòng 4: ngôn ngữ gốc phải là vi, en hoặc ja');
    await expect(notice).toContainText('Dòng 5: thiếu cách dịch sang ngôn ngữ khác');
    await expect(page.getByTestId('term-table').locator('tbody tr')).toHaveCount(3);

    // FR-GLO-009, 012: tải mẫu, xuất bộ.
    await page.getByRole('button', { name: 'Xuất Excel' }).click();
    await expect(notice).toContainText('Đã lưu file Dự án ABC.xlsx.');
    expect(existsSync(join(out, 'Dự án ABC.xlsx'))).toBe(true);
    await page.getByRole('button', { name: 'Tải file mẫu' }).click();
    await expect.poll(() => existsSync(join(out, 'Mau tu dien.xlsx'))).toBe(true);

    // FR-GLO-013: bôi đen → Thêm vào từ điển (sự kiện menu chuột phải gửi từ main).
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('glossary:add-selection', { text: '検収' });
    });
    await expect(page.getByRole('heading', { name: 'Thêm vào từ điển' })).toBeVisible();
    await expect(page.getByLabel('Thuật ngữ gốc')).toHaveValue('検収');
    await expect(page.getByLabel('Ngôn ngữ gốc')).toHaveValue('ja-JP');
    await expect(page.getByLabel('Thêm vào bộ')).toHaveValue(/\d+/);
    await page.getByLabel('Tiếng Việt').fill('nghiệm thu');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await page.getByRole('button', { name: 'Dự án ABC' }).click();
    await expect(page.getByTestId('term-table').locator('tbody tr')).toHaveCount(4);

    // FR-GLO-002: đổi tên, xóa có xác nhận.
    await page.getByRole('button', { name: 'Đổi tên' }).click();
    await page.getByLabel('Đổi tên').fill('Dự án ABC (2026)');
    await page.getByRole('button', { name: 'Lưu tên' }).click();
    await expect(page.getByRole('heading', { name: 'Dự án ABC (2026)' })).toBeVisible();
    await page.getByRole('button', { name: 'Xóa bộ' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('cùng 4 thuật ngữ');
    await page.getByRole('alertdialog').locator('..').getByRole('button', { name: 'Xóa bộ' }).click();
    await expect(page.getByText('Chưa có bộ từ điển nào.')).toBeVisible();
  } finally {
    await closeApp(app);
    removeDir(dir);
  }
});
