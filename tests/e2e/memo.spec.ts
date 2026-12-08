import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';

/**
 * AT-C12: memo tự động với Claude Code giả (không gọi Claude thật). Kịch bản 8 câu, mỗi câu cách 1 giây
 * để mốc [mm:ss] trong memo trỏ đúng một câu.
 */
type G = { api: RendererApi };

async function launch(claude: 'ready' | 'missing'): Promise<{ app: ElectronApplication; page: Page; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-memo-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(8, 1)));
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  const app = await electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: claude,
      TRANSLATE_APP_FAKE_STT: join(dir, 'fake-stt.json'),
    },
  });
  const page = await app.firstWindow();
  await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
  await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
  await page.getByRole('button', { name: 'Trước khi họp' }).click();
  return { app, page, dir };
}

/** Họp tới khi đủ 8 câu, đánh dấu câu 3 quan trọng, rồi kết thúc. Trả id câu 3. */
async function meetAndEnd(page: Page): Promise<number> {
  await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
  await page.getByLabel('Tên cuộc họp').fill('Họp memo AT-C12');
  await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
  await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
  const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
  const id = m?.id ?? '';
  const list = () => page.evaluate((mid) => (globalThis as unknown as G).api.invoke('meeting:list-segments', mid), id);
  await expect.poll(async () => (await list()).length, { timeout: 30_000 }).toBe(8);
  const third = (await list())[2]?.id ?? -1;
  await page.evaluate((sid) => (globalThis as unknown as G).api.invoke('segment:set-important', sid, true), third);
  await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
  await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
  return third;
}

test('AT-C12, FR-MEMO-001..010: kết thúc họp → memo tự tạo; bấm mốc tới câu; sửa; tạo lại có xác nhận', async () => {
  const { app, page, dir } = await launch('ready');
  try {
    const important = await meetAndEnd(page);
    const memo = page.getByTestId('memo-main');
    await expect(memo.getByRole('heading', { name: 'Họp memo AT-C12' })).toBeVisible();
    await expect(memo).toContainText('Ngày giờ:');
    await expect(memo).toContainText('Cuộc họp có 8 câu.');
    await expect(memo.getByRole('heading', { name: 'Vấn đề còn mở' })).toBeVisible();
    await expect(memo).toContainText('Người phụ trách: chưa rõ; Việc: Gửi báo giá.; Hạn: chưa rõ');

    // FR-MEMO-006, 007: quyết định trỏ về câu đã đánh dấu; bấm mốc thì câu đó được chọn trong bản ghi.
    const decision = memo.getByRole('listitem').filter({ hasText: 'Chốt nội dung câu quan trọng.' });
    await decision.getByRole('button').click();
    await expect(page.locator(`[data-seg="${important}"]`)).toHaveClass(/is-target/);
    await expect(page.locator(`[data-seg="${important}"]`)).toBeFocused();

    // FR-MEMO-009
    await page.getByRole('button', { name: 'Sửa memo' }).click();
    await page.getByLabel('Nội dung memo (markdown)').fill('# Memo đã sửa\n\n- Ý sửa tay [00:02]');
    await page.getByRole('button', { name: 'Lưu', exact: true }).click();
    await expect(memo).toContainText('Ý sửa tay');
    await expect(page.getByText('Đã sửa tay')).toBeVisible();

    // FR-MEMO-010
    await page.getByRole('button', { name: 'Tạo lại', exact: true }).click();
    await expect(page.getByRole('alertdialog')).toContainText('kể cả phần bạn đã sửa tay');
    await page.getByRole('button', { name: 'Tạo lại memo' }).click();
    await expect(memo).toContainText('Cuộc họp có 8 câu.');
    await expect(page.getByText('Đã sửa tay')).toHaveCount(0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('AT-C12, FR-MEMO-011, 013: không có Claude Code → báo lỗi, sao chép prompt + bản ghi, dán kết quả thành memo', async () => {
  const { app, page, dir } = await launch('missing');
  try {
    await meetAndEnd(page);
    await expect(page.getByTestId('memo-error')).toContainText('Không tạo được memo');
    await expect(page.getByTestId('memo-fallback')).toBeVisible();

    await page.getByRole('button', { name: 'Sao chép prompt + bản ghi' }).click();
    await expect(page.getByText('Đã sao chép.')).toBeVisible();
    const copied = await app.evaluate(({ clipboard }) => clipboard.readText());
    expect(copied).toContain('Bạn là thư ký cuộc họp');
    expect(copied).toContain('[QUAN TRỌNG]');
    expect(copied).toContain('文1です。 => Câu dịch 1.');

    await page.getByRole('button', { name: 'Dùng làm memo' }).click();
    await expect(page.getByText('Chưa có nội dung để dùng.')).toBeVisible();
    await page.getByLabel('Kết quả từ Claude (JSON hoặc văn bản)').fill('## Tóm tắt\n- Khách đồng ý báo giá [00:02]');
    await page.getByRole('button', { name: 'Dùng làm memo' }).click();
    const memo = page.getByTestId('memo-main');
    await expect(memo).toContainText('Khách đồng ý báo giá');
    await expect(memo.getByRole('heading', { name: 'Họp memo AT-C12' })).toBeVisible();
    await expect(page.getByTestId('memo-error')).toHaveCount(0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
