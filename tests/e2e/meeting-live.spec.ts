import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript, meetingSentences } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

/**
 * AT-C07: pipeline họp với FakeStt (kịch bản 20 câu, không gọi Soniox). Âm thanh lấy từ micro giả của Chromium,
 * nên kịch bản chạy theo thời gian thực (~4 giây).
 */
let app: ElectronApplication;
let page: Page;
let dir: string;
let meetingId = '';

type G = { api: RendererApi };

test.describe.serial('AT-C07: pipeline họp realtime', () => {
  test.beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-live-'));
    const scriptPath = join(dir, 'fake-stt.json');
    writeFileSync(scriptPath, JSON.stringify(meetingScript()));
    const args = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', resolve(__dirname, '../..')];
    if (process.platform === 'linux' && process.env['CI']) args.unshift('--no-sandbox');
    app = await electron.launch({
      args,
      env: {
        ...process.env,
        TRANSLATE_APP_E2E: '1',
        TRANSLATE_APP_USER_DATA: join(dir, 'data'),
        TRANSLATE_APP_FAKE_CLAUDE: 'ready',
        TRANSLATE_APP_FAKE_STT: scriptPath,
      },
    });
    page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
  });
  test.afterAll(async () => {
    if (meetingId) await page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:end', id), meetingId);
    await closeApp(app);
    removeDir(dir);
  });

  test('AT-C07, FR-MEET-008: kịch bản 20 câu → đủ 20 câu trong CSDL, đúng người nói, nguồn âm, câu khác ngôn ngữ "Không dịch"', async () => {
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByLabel('Tên cuộc họp').fill('Họp AT-C07');
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');

    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    meetingId = m?.id ?? '';
    const list = () =>
      page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:list-segments', id), meetingId);
    await expect.poll(async () => (await list()).length, { timeout: 30_000 }).toBe(20);
    const segs = await list();
    const want = meetingSentences();
    expect(segs.map((s) => s.text)).toEqual(want.map((w) => w.text));
    expect(segs.map((s) => s.sourceChannel)).toEqual(want.map(() => 'mic'));
    expect(segs.map((s) => s.speakerLabel)).toEqual(want.map((w) => (w.speaker ? `mic:${w.speaker}` : null)));
    expect(segs.map((s) => s.translationState)).toEqual(want.map((w) => (w.lang === 'ja-JP' ? 'done' : 'skipped')));
    expect(segs.filter((s) => s.lowConfidence).map((s) => s.text)).toEqual(['文11です。']);

    // Hiển thị (danh sách ảo hóa, đang theo câu mới nhất): câu cuối có bản dịch, câu trước "Không dịch".
    const rows = page.getByTestId('segment');
    await expect(rows.last()).toContainText('Câu dịch 20.');
    await expect(rows.filter({ hasText: 'Câu nói 19.' })).toContainText('Không dịch');
  });

  test('AT-C19, FR-TRN-018, 019: Claude Code (giả) kiểm tra theo lô trong lúc họp, câu bị sửa thay ngay trong ô dịch', async () => {
    const list = () =>
      page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:list-segments', id), meetingId);
    // 14 câu tiếng Nhật đã dịch ≥ 8 → gửi ngay một lô.
    await expect
      .poll(async () => (await list()).filter((s) => s.verifyStatus !== 'unchecked').length)
      .toBeGreaterThanOrEqual(8);
    const fixed = (await list()).filter((s) => s.verifyStatus === 'fixed');
    for (const s of fixed) {
      expect(s.translation).toMatch(/\(đã sửa\)$/);
      expect(s.translationMt).toBe(s.translation?.replace(' (đã sửa)', ''));
    }
    await expect(page.getByTestId('verify-status').first()).toBeVisible();
  });

  test('FR-MEET-009..011: tạm dừng rồi tiếp tục', async () => {
    await page.getByRole('button', { name: 'Tạm dừng' }).click();
    await expect(page.getByTestId('meeting-state')).toHaveText('Tạm dừng');
    await expect(page.getByText('Đang tạm dừng: app không thu âm.')).toBeVisible();
    await page.getByRole('button', { name: 'Tiếp tục' }).click();
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
  });

  test('FR-MEET-012: đảo chiều dịch', async () => {
    await page.getByRole('button', { name: 'Đảo chiều dịch' }).click();
    await expect(page.getByTestId('meeting-direction')).toHaveAttribute('aria-label', /Tiếng Việt → Tiếng Nhật/);
  });

  test('FR-MEET-018: đóng cửa sổ khi đang họp thì hỏi; chọn Hủy thì cửa sổ vẫn mở', async () => {
    await app.evaluate(({ dialog }) => {
      const g = globalThis as unknown as { asked: number };
      g.asked = 0;
      dialog.showMessageBox = (async () => {
        g.asked++;
        return { response: 1, checkboxChecked: false };
      }) as typeof dialog.showMessageBox;
    });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close());
    await expect.poll(() => app.evaluate(() => (globalThis as unknown as { asked: number }).asked)).toBe(1);
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
  });

  test('FR-MEET-014: kết thúc cần xác nhận, sau đó cuộc họp Đã kết thúc', async () => {
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Tiếp tục họp' }).click();
    await expect(page.getByTestId('meeting-state')).toHaveText('Đang họp');
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    // FR-MEMO-001: kết thúc họp → sang màn memo.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
    await page.getByRole('button', { name: 'Về trang chính' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
    expect(await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'))).toBeNull();
    // FR-TRN-022: sau khi kết thúc, mọi câu đã dịch được kiểm tra bù.
    await expect
      .poll(
        async () =>
          (
            await page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:list-segments', id), meetingId)
          ).filter((s) => s.translationState === 'done' && s.verifyStatus === 'unchecked').length,
      )
      .toBe(0);
    meetingId = '';
  });
});
