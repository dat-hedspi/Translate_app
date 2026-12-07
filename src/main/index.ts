import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, shell } from 'electron';
import vi from '../renderer/i18n/vi.json';
import { readAppInfo } from './app-info';
import { registerIpcHandlers } from './ipc';

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: vi.app.title,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.once('ready-to-show', () => win.show());

  // Không mở cửa sổ mới trong app; link ngoài mở bằng trình duyệt.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return win;
}

void app.whenReady().then(() => {
  registerIpcHandlers(ipcMain, {
    'app:get-info': () =>
      readAppInfo({ getName: () => app.getName(), getVersion: () => app.getVersion(), platform: process.platform }),
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
