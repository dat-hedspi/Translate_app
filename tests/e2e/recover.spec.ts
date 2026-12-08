import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';

type G = { api: RendererApi };

function launch(dir: string, extra: Record<string, string> = {}): Promise<ElectronApplication> {
  const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
  if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
  return electron.launch({
    args,
    env: {
      ...process.env,
      TRANSLATE_APP_E2E: '1',
      TRANSLATE_APP_USER_DATA: join(dir, 'data'),
      TRANSLATE_APP_FAKE_CLAUDE: 'ready',
      TRANSLATE_APP_FAKE_STT: join(dir, 'fake-stt.json'),
      ...extra,
    },
  });
}

test('AT-C15, FR-MEET-016: giết tiến trình giữa cuộc họp → mở lại có hộp hỏi; Tiếp tục thì ghi tiếp cùng cuộc họp', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-recover-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(8, 0.2)));
  let app = await launch(dir);
  try {
    let page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByLabel('Tên cuộc họp').fill('Họp bị tắt ngang');
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    const id = m?.id ?? '';
    const count = () =>
      page.evaluate(
        async (mid) => (await (globalThis as unknown as G).api.invoke('meeting:list-segments', mid)).length,
        id,
      );
    await expect.poll(count).toBe(8);

    app.process().kill('SIGKILL'); // tắt đột ngột
    await new Promise((r) => setTimeout(r, 500));

    app = await launch(dir);
    page = await app.firstWindow();
    const dialog = page.getByRole('dialog', { name: 'Có cuộc họp bị gián đoạn' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Họp bị tắt ngang');
    await dialog.getByRole('button', { name: 'Tiếp tục cuộc họp' }).click();
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
    expect((await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished')))?.id).toBe(id);
    await expect.poll(count, { timeout: 20_000 }).toBe(16); // ghi tiếp vào cùng cuộc họp

    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('AT-C15, FR-MEET-016: chọn "Kết thúc và lưu" → sang memo; "Để sau" → cuộc họp còn trong Lịch sử, trạng thái Gián đoạn', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-recover2-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(3, 0.2)));
  let app = await launch(dir);
  try {
    let page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    for (const name of ['Họp một']) {
      await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
      await page.getByRole('button', { name: 'Trước khi họp' }).click();
      await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
      await page.getByLabel('Tên cuộc họp').fill(name);
      await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
      await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
      await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
    }
    app.process().kill('SIGKILL');
    await new Promise((r) => setTimeout(r, 500));

    app = await launch(dir);
    page = await app.firstWindow();
    await page.getByRole('dialog').getByRole('button', { name: 'Để sau' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Lịch sử' }).click();
    await expect(page.getByTestId('history-row').first()).toContainText('Gián đoạn');

    await app.close();
    app = await launch(dir);
    page = await app.firstWindow();
    await page.getByRole('dialog').getByRole('button', { name: 'Kết thúc và lưu' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
    await expect(page.getByTestId('memo-main')).toContainText('Họp một');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('AT-C15, FR-SYS-006, 007: kiểm tra mạng / key / Claude Code; thu thử có mức âm và lời nhận dạng thử', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-device-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(4, 0.3)));
  const app = await launch(dir);
  try {
    const page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Kiểm tra thiết bị' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kiểm tra thiết bị');
    await page.getByRole('button', { name: 'Kiểm tra', exact: true }).click();
    await expect(page.getByTestId('dev-internet')).toHaveText('Có kết nối');
    await expect(page.getByTestId('dev-soniox')).toHaveText('Key hợp lệ');
    await expect(page.getByTestId('dev-claude')).toHaveText('Đã cài và đăng nhập');

    await page.getByRole('button', { name: 'Bắt đầu thu thử' }).click();
    await expect(page.getByTestId('dev-level-mic')).toBeVisible();
    await expect(page.getByTestId('dev-transcript')).toContainText('文1です。', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Dừng' }).click();
    await expect(page.getByTestId('dev-message')).toContainText('Đã dừng thu thử.');
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
