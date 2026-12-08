/**
 * C11: cửa sổ nhỏ luôn nổi (FR-DSP-011, 012).
 * - Không khung, kéo bằng vùng đầu cửa sổ; luôn nằm trên cùng, kể cả khi ứng dụng họp đang toàn màn hình
 *   (macOS: mức `screen-saver` + hiện trên mọi Space / màn hình toàn màn hình).
 * - Bật: thu nhỏ cửa sổ chính; tắt (nút trong cửa sổ nhỏ hoặc đóng cửa sổ): hiện lại cửa sổ chính. Cuộc họp không bị ảnh hưởng
 *   vì phiên họp chạy ở main, hai cửa sổ chỉ là hai màn hình của cùng luồng sự kiện.
 */
import { join } from 'node:path';
import { app, BrowserWindow, screen } from 'electron';

export interface MiniWindowDeps {
  getMain(): BrowserWindow | null;
  /** Báo trạng thái cho renderer cửa sổ chính (nút bật / tắt). */
  onChange(open: boolean): void;
  isAppUrl(url: string): boolean;
}

const WIDTH = 460;
const HEIGHT = 210;

export class MiniWindowController {
  private win: BrowserWindow | null = null;

  constructor(private readonly deps: MiniWindowDeps) {}

  get window(): BrowserWindow | null {
    return this.win && !this.win.isDestroyed() ? this.win : null;
  }

  isOpen(): boolean {
    return this.window !== null;
  }

  open(): boolean {
    if (this.window) {
      this.window.show();
      return true;
    }
    const area = screen.getPrimaryDisplay().workArea;
    const win = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      minWidth: 320,
      minHeight: 140,
      x: area.x + area.width - WIDTH - 24,
      y: area.y + area.height - HEIGHT - 24,
      frame: false,
      resizable: true,
      skipTaskbar: false,
      alwaysOnTop: true,
      fullscreenable: false,
      backgroundColor: '#14181f',
      show: false,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    // Nổi trên cả cửa sổ toàn màn hình của Zoom / Teams (mức cao nhất cửa sổ thường dùng được).
    win.setAlwaysOnTop(true, process.platform === 'darwin' ? 'screen-saver' : 'floating');
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e, url) => {
      if (!this.deps.isAppUrl(url)) e.preventDefault();
    });
    win.once('ready-to-show', () => win.showInactive());
    win.on('closed', () => {
      this.win = null;
      this.restoreMain();
      this.deps.onChange(false);
    });
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (!app.isPackaged && devUrl) void win.loadURL(`${devUrl}#mini`);
    else void win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'mini' });
    this.win = win;
    this.deps.getMain()?.minimize();
    this.deps.onChange(true);
    return true;
  }

  /** FR-DSP-012. */
  close(): boolean {
    const win = this.window;
    if (!win) {
      this.restoreMain();
      return false;
    }
    win.close(); // 'closed' khôi phục cửa sổ chính
    return true;
  }

  private restoreMain(): void {
    const main = this.deps.getMain();
    if (!main || main.isDestroyed()) return;
    if (main.isMinimized()) main.restore();
    main.show();
    main.focus();
  }
}
