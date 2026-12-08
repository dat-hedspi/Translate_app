import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';
import { closeApp, removeDir } from './helpers';

/** AT-C08: màn hai khung với kịch bản giả 200 câu (FakeStt, ~4 giây âm thanh micro giả). */
let app: ElectronApplication;
let page: Page;
let dir: string;
let meetingId = '';

type G = { api: RendererApi };
const segments = () =>
  page.evaluate((id) => (globalThis as unknown as G).api.invoke('meeting:list-segments', id), meetingId);

test.describe.serial('AT-C08: giao diện hai khung', () => {
  test.beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'translate-app-e2e-board-'));
    const scriptPath = join(dir, 'fake-stt.json');
    writeFileSync(scriptPath, JSON.stringify(meetingScript(200, 0.02)));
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

  test('FR-DSP-001, 015: hai khung, "Đang nghe…" khi chưa có câu; 200 câu chỉ vẽ phần đang thấy', async () => {
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    await expect(page.getByText('日本語')).toBeVisible();
    await expect(page.getByText('Tiếng Việt', { exact: true }).first()).toBeVisible();
    const m = await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished'));
    meetingId = m?.id ?? '';

    await expect.poll(async () => (await segments()).length, { timeout: 30_000 }).toBe(200);
    const drawn = await page.getByTestId('segment').count();
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(60); // danh sách ảo hóa
    // FR-DSP-002, 004: đang theo câu mới nhất, bản dịch nằm cùng hàng với câu gốc.
    const last = page.getByTestId('segment').last();
    await expect(last).toContainText('文200です。');
    await expect(last).toContainText('Câu dịch 200.');
    await expect(page.getByTestId('meeting-clock')).toHaveText(/^\d\d:\d\d$/);
  });

  test('FR-DSP-005, 006: cuộn lên thì dừng tự cuộn và hiện "Về câu mới nhất"; bấm thì về câu mới nhất', async () => {
    const board = page.getByTestId('two-pane');
    await expect(board).toHaveAttribute('data-follow', 'true');
    await page.getByTestId('pane-scroll').hover();
    await page.mouse.wheel(0, -3000);
    await expect(board).toHaveAttribute('data-follow', 'false');
    await expect(page.getByTestId('segment').last()).not.toContainText('文200です。');
    await page.getByRole('button', { name: 'Về câu mới nhất' }).click();
    await expect(board).toHaveAttribute('data-follow', 'true');
    await expect(page.getByRole('button', { name: 'Về câu mới nhất' })).toHaveCount(0);
    await expect(page.getByTestId('segment').last()).toContainText('文200です。');
  });

  test('FR-SPK-002: đổi tên người nói áp dụng cho mọi câu của người đó', async () => {
    await page
      .getByTestId('segment')
      .last()
      .getByRole('button', { name: /Người nói/ })
      .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(/Tên cho Người nói 2/).fill('Tanaka');
    await dialog.getByRole('button', { name: 'Đổi tên' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('segment').last()).toContainText('Tanaka');
    const even = page.getByTestId('segment').filter({ hasText: /文(19[02468]|198)です/ });
    for (const row of await even.all()) await expect(row).toContainText('Tanaka');
    const speakers = await page.evaluate(
      (id) => (globalThis as unknown as G).api.invoke('speaker:list', id),
      meetingId,
    );
    expect(speakers).toContainEqual({ label: 'mic:2', displayName: 'Tanaka' });
  });

  test('FR-SPK-003: đổi người nói của riêng một câu', async () => {
    const row = page.getByTestId('segment').filter({ hasText: '文197です。' });
    await row.getByRole('button', { name: /Người nói 1/ }).click();
    await page.getByRole('dialog').getByLabel('Hoặc chỉ câu này là của').selectOption({ label: 'Tanaka' });
    await page.getByRole('dialog').getByRole('button', { name: 'Đổi cho câu này' }).click();
    await expect(row).toContainText('Tanaka');
    const segs = await segments();
    expect(segs.find((s) => s.text === '文197です。')?.speakerLabel).toBe('mic:2');
    expect(segs.find((s) => s.text === '文195です。')?.speakerLabel).toBe('mic:1');
  });

  test('FR-DSP-010, 013: đánh dấu quan trọng và ghi chú được lưu vào CSDL', async () => {
    const row = page.getByTestId('segment').filter({ hasText: '文198です。' });
    await row.getByRole('button', { name: 'Đánh dấu quan trọng' }).click();
    await expect(row.getByRole('button', { name: 'Bỏ đánh dấu' })).toHaveAttribute('aria-pressed', 'true');
    expect((await segments()).filter((s) => s.important).map((s) => s.text)).toEqual(['文198です。']);

    await page.getByLabel('Ghi chú').fill('Khách hỏi lại hạn giao');
    await page.getByLabel('Ghi chú').press('Enter');
    await expect(page.getByTestId('note-count')).toHaveText('1 ghi chú');
    const notes = await page.evaluate((id) => (globalThis as unknown as G).api.invoke('note:list', id), meetingId);
    expect(notes.map((n) => n.text)).toEqual(['Khách hỏi lại hạn giao']);
  });

  test('FR-DSP-008, 009: cỡ chữ và bố cục áp dụng ngay và được nhớ', async () => {
    await page.getByRole('button', { name: 'Chữ to hơn' }).click();
    await expect(page.locator('main.meeting-page')).toHaveClass(/fs-l/);
    await page.getByRole('button', { name: 'Hai khung trên - dưới' }).click();
    await expect(page.getByTestId('two-pane')).toHaveClass(/tb/);
    await expect(page.getByRole('region', { name: 'Khung lời gốc' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Khung bản dịch' })).toBeVisible();
    const prefs = await page.evaluate(() => (globalThis as unknown as G).api.invoke('display:get-prefs'));
    expect(prefs).toEqual({ fontScale: 'l', layout: 'tb' });
  });

  test('FR-DSP-007: trên-dưới, cuộn khung lời gốc thì khung bản dịch về cùng câu', async () => {
    const panes = await page.getByTestId('pane-scroll').all();
    const [srcPane, trPane] = panes;
    if (!srcPane || !trPane) throw new Error('thiếu khung');
    /** Chỉ số câu đầu tiên đang thấy trong một khung. */
    const firstIndex = (pane: typeof srcPane) =>
      pane.evaluate((el) => {
        const top = el.getBoundingClientRect().top;
        const item = [...el.querySelectorAll('[data-index]')].find((n) => n.getBoundingClientRect().bottom > top + 2);
        return Number(item?.getAttribute('data-index') ?? -1);
      });
    await srcPane.hover();
    await page.mouse.wheel(0, -4000);
    await expect(page.getByTestId('two-pane')).toHaveAttribute('data-follow', 'false');
    await expect.poll(() => firstIndex(srcPane)).toBeLessThan(190);
    await expect
      .poll(async () => Math.abs((await firstIndex(srcPane)) - (await firstIndex(trPane))))
      .toBeLessThanOrEqual(1);
  });

  test('kết thúc cuộc họp', async () => {
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    // FR-MEMO-001: kết thúc họp → sang màn memo.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Memo cuộc họp');
    await page.getByRole('button', { name: 'Về trang chính' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trước khi họp');
    meetingId = '';
  });
});
