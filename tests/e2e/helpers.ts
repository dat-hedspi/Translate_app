import { rmSync } from 'node:fs';
import type { ElectronApplication } from '@playwright/test';
import type { RendererApi } from '../../src/shared/ipc-contract';

type G = { api: RendererApi };

const within = <T>(p: Promise<T>, ms: number): Promise<T | 'timeout'> =>
  Promise.race([p, new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), ms))]);

/**
 * Đóng app sau test. Cuộc họp còn Đang họp / Tạm dừng thì kết thúc trước, vì app hỏi "Kết thúc cuộc họp?" khi đóng
 * cửa sổ (FR-MEET-018) và lệnh đóng sẽ treo. Quá 10 giây vẫn chưa đóng được thì giết tiến trình.
 */
export async function closeApp(app: ElectronApplication | undefined): Promise<void> {
  if (!app) return;
  const page = app.windows()[0];
  if (page) {
    await within(
      page
        .evaluate(async () => {
          const g = globalThis as unknown as G;
          const m = await g.api.invoke('meeting:get-unfinished');
          if (m && (m.status === 'active' || m.status === 'paused')) await g.api.invoke('meeting:end', m.id);
        })
        .catch(() => undefined),
      5000,
    );
  }
  const closed = await within(
    app.close().catch(() => undefined),
    10_000,
  );
  if (closed === 'timeout') app.process().kill('SIGKILL');
}

/** Xóa thư mục tạm; Windows có thể còn giữ file vài trăm ms sau khi app thoát nên thử lại. */
export function removeDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
