import { execFileSync } from 'node:child_process';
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
  if (closed === 'timeout') killTree(app);
}

/**
 * Tắt đột ngột cả app (giả lập app bị tắt / máy sập). Trên Windows, `kill` chỉ giết tiến trình chính, các tiến trình
 * con của Electron (renderer, GPU…) còn sống và giữ file dữ liệu: dùng `taskkill /T /F` để giết cả cây.
 */
export function killTree(app: ElectronApplication): void {
  const pid = app.process().pid;
  if (process.platform === 'win32' && pid !== undefined) {
    try {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // tiến trình đã thoát
    }
    return;
  }
  app.process().kill('SIGKILL');
}

/**
 * Dọn thư mục tạm của test. Windows có thể còn giữ file một lúc sau khi app thoát: thử lại, vẫn không được thì bỏ qua
 * (thư mục nằm trong thư mục tạm của hệ điều hành; dọn dẹp không phải điều test kiểm tra).
 */
export function removeDir(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  } catch {
    // bỏ qua
  }
}
