import { _electron as electron, expect, test } from '@playwright/test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { RendererApi } from '../../src/shared/ipc-contract';
import { meetingScript } from '../fixtures/meeting-script';

type G = { api: RendererApi };

/** Số câu của một cuộc họp 4 giờ (khoảng 1 câu / 6 giây; SRS ước tính ~2.000 câu). */
const SENTENCES = 2400;
/** Nén thời gian: 0,05 giây âm thanh giả mỗi câu → 2.400 câu trong ~2 phút. */
const STEP = 0.05;

/**
 * C17 soak rút gọn với Soniox / Claude Code giả: cuộc họp có số câu của 4 giờ, đo RAM / CPU của mọi tiến trình
 * Electron, độ phản hồi giao diện, kiểm tra theo ngữ cảnh và memo. Không thay cho soak 4 giờ thật (test tay, test-log C17).
 */
test('NFR-CAP-001, NFR-PERF-004: cuộc họp 2.400 câu không treo, RAM trong giới hạn, giao diện vẫn phản hồi', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'translate-app-soak-'));
  writeFileSync(join(dir, 'fake-stt.json'), JSON.stringify(meetingScript(SENTENCES, STEP)));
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
  const samples: { t: number; rssMb: number; cpu: number; segments: number }[] = [];
  try {
    const page = await app.firstWindow();
    await page.evaluate(() => (globalThis as unknown as G).api.invoke('setup:save-soniox-key', 'valid-e2e-KEY1'));
    await page.getByRole('button', { name: 'Cài đặt', exact: true }).click();
    await page.getByRole('button', { name: 'Trước khi họp' }).click();
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByLabel('Tên cuộc họp').fill('Soak 4 giờ (rút gọn)');
    await page.getByRole('button', { name: 'Bắt đầu cuộc họp' }).click();
    await page.getByRole('button', { name: 'Đã thông báo, bắt đầu' }).click();
    const id = (await page.evaluate(() => (globalThis as unknown as G).api.invoke('meeting:get-unfinished')))?.id ?? '';
    const count = async () =>
      (await page.evaluate((mid) => (globalThis as unknown as G).api.invoke('meeting:list-segments', mid), id)).length;

    const started = Date.now();
    for (;;) {
      const metrics = await app.evaluate(({ app: a }) =>
        a.getAppMetrics().map((m) => ({ kb: m.memory.workingSetSize, cpu: m.cpu.percentCPUUsage })),
      );
      const n = await count();
      samples.push({
        t: Math.round((Date.now() - started) / 1000),
        rssMb: Math.round(metrics.reduce((s, m) => s + m.kb, 0) / 1024),
        cpu: Math.round(metrics.reduce((s, m) => s + m.cpu, 0)),
        segments: n,
      });
      if (n >= SENTENCES || Date.now() - started > 6 * 60_000) break;
      await page.waitForTimeout(10_000);
    }
    expect(await count()).toBe(SENTENCES);

    // Giao diện vẫn phản hồi: một lời gọi IPC + vẽ lại trong thời gian ngắn, cuộn về đầu thấy câu đầu tiên.
    const t0 = Date.now();
    await page
      .getByTestId('pane-scroll')
      .first()
      .evaluate((el) => el.scrollTo({ top: 0 }));
    await expect(page.getByText('文1です。', { exact: true }).first()).toBeVisible({ timeout: 5000 });
    const scrollMs = Date.now() - t0;

    // Kiểm tra theo ngữ cảnh theo kịp (FR-TRN-019) và memo tạo được cho bản ghi lớn.
    await page.getByRole('button', { name: 'Kết thúc cuộc họp' }).click();
    await page.getByRole('button', { name: 'Kết thúc', exact: true }).click();
    const t1 = Date.now();
    await expect(page.getByTestId('memo-main')).toContainText(`Cuộc họp có ${SENTENCES} câu.`, { timeout: 180_000 });
    const memoMs = Date.now() - t1;
    const segs = await page.evaluate(
      (mid) => (globalThis as unknown as G).api.invoke('meeting:list-segments', mid),
      id,
    );
    const unchecked = segs.filter((s) => s.translationState === 'done' && s.verifyStatus === 'unchecked').length;

    const peakMb = Math.max(...samples.map((s) => s.rssMb));
    const report = { sentences: SENTENCES, samples, peakMb, scrollMs, memoMs, unchecked };
    mkdirSync('test-results', { recursive: true });
    writeFileSync('test-results/soak.json', JSON.stringify(report, null, 2));
    process.stdout.write(`SOAK ${JSON.stringify({ peakMb, scrollMs, memoMs, unchecked })}\n`);

    expect(unchecked).toBe(0); // kiểm tra bù xong trước khi tạo memo (FR-TRN-022)
    expect(peakMb).toBeLessThan(1200); // tổng mọi tiến trình Electron; NFR-PERF-004 (≤ 600 MB) đo trên bản cài, test tay
    expect(scrollMs).toBeLessThan(3000);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
