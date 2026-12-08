import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  app,
  BrowserWindow,
  clipboard,
  net,
  desktopCapturer,
  dialog,
  ipcMain,
  Menu,
  session,
  shell,
  systemPreferences,
  type WebContents,
} from 'electron';
import type { IpcEventChannel, IpcEventContract } from '@shared/ipc-contract';
import vi from '../renderer/i18n/vi.json';
import { readAppInfo } from './app-info';
import { AudioCaptureService } from './audio/capture-service';
import { isParecAvailable, LinuxSystemSource } from './audio/linux-system-source';
import { getMonitorVolumePercent, setMonitorVolumeFull } from './audio/linux-monitor-volume';
import { checkCapturePermissions, type MediaAccessProbe } from './audio/permissions';
import { clampRecordSeconds, isCaptureMode, isRendererError, isSourceKind, toPcmFrame } from './audio/validate';
import { registerIpcHandlers } from './ipc';
import { MiniWindowController } from './mini-window';
import { releasePageFromConfig, UpdateService, type UpdaterLike } from './update/update-service';
import { autoUpdater } from 'electron-updater';
import { logEvent } from './log';
import { ElectronSecretBox } from './storage/electron-secret-box';
import { isStorageError, openAppStorage, type AppStorage } from './storage';
import { FakeSecretBox, type SecretBox } from './storage/secret-box';
import { checkClaudeCode, createCommandRunner, fakeCommandRunner } from './setup/claude-code-status';
import { SetupService } from './setup/setup-service';
import { DeviceCheckService } from './setup/device-check';
import { MeetingSetupService } from './meeting/meeting-setup';
import { MeetingSessionManager } from './meeting/meeting-session';
import { MeetingContentService } from './meeting/meeting-content';
import { ExportService, SAVE_DIALOG_TEXT } from './export/export-service';
import { GlossaryService } from './glossary/glossary-service';
import { HistoryService } from './meeting/history';
import { MemoService } from './meeting/memo-service';
import { memoContentSchema } from './meeting/memo-format';
import { VerifyQueue, verifyResultSchema } from './meeting/verify-queue';
import { createCliRunner, FakeClaudeCodeRunner, type ClaudeCodeRunner } from './claude/claude-code-runner';
import { FakeSttProvider, parseSttScript } from './providers/stt/fake';
import { SonioxSttProvider } from './providers/stt/soniox';
import type { SttProvider } from './providers/stt/types';
import { canStartMeeting } from '@shared/setup';
import { FakeSonioxKeyChecker, HttpSonioxKeyChecker } from './setup/soniox-key-checker';

let mainWindow: BrowserWindow | null = null;
let storage: AppStorage | null = null;

/**
 * Chỉ dùng cho E2E (bản chưa đóng gói): thư mục dữ liệu tạm và bỏ qua hộp thoại quyền của hệ điều hành,
 * vì E2E dùng micro giả của Chromium (--use-fake-device-for-media-stream).
 */
// Giao diện tiếng Việt: ô chọn ngày, định dạng số của Chromium theo vi (dd/mm/yyyy).
app.commandLine.appendSwitch('lang', 'vi');

const e2e = !app.isPackaged && process.env['TRANSLATE_APP_E2E'] === '1';
const e2eUserData = process.env['TRANSLATE_APP_USER_DATA'];
if (e2e && e2eUserData) app.setPath('userData', e2eUserData);
// C16: thư mục dữ liệu cố định "translate-app" (không theo tên hiển thị có dấu), giống nhau giữa bản dev và bản cài;
// trình gỡ cài trên Windows xóa đúng thư mục này khi người dùng chọn (FR-SYS-009).
else app.setPath('userData', join(app.getPath('appData'), 'translate-app'));

function sendEvent<C extends IpcEventChannel>(
  target: WebContents | undefined,
  channel: C,
  payload: IpcEventContract[C],
) {
  if (target && !target.isDestroyed()) target.send(channel, payload);
}

function isAppUrl(url: string): boolean {
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl && url.startsWith(new URL(devUrl).origin)) return true;
  return url.startsWith('file://');
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#14181f',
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

  // FR-DSP-014: chọn chữ trong hai khung rồi bấm chuột phải → Sao chép (Ctrl/Cmd+C vẫn dùng được).
  win.webContents.on('context-menu', (_e, params) => {
    const text = params.selectionText.trim();
    if (!text) return;
    Menu.buildFromTemplate([
      { label: vi.meeting.copy, role: 'copy' },
      // FR-GLO-013: mở form thêm thuật ngữ với đoạn đã bôi đen (ngắn, không ghi log).
      ...(params.isEditable || text.length > 300
        ? []
        : [
            {
              label: vi.glossary.addFromSelection,
              click: () => sendEvent(win.webContents, 'glossary:add-selection', { text }),
            },
          ]),
    ]).popup({ window: win });
  });

  // Không mở cửa sổ mới trong app; link ngoài mở bằng trình duyệt.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isAppUrl(url)) e.preventDefault();
  });

  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return win;
}

/** Quyền media chỉ cấp cho trang của app; thu âm thanh hệ thống trên Windows/macOS qua loopback (ADR-002). */
function setupMediaPermissions(): void {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback, details) => {
    const origin = 'requestingUrl' in details ? details.requestingUrl : '';
    callback(permission === 'media' && isAppUrl(origin));
  });
  ses.setPermissionCheckHandler(
    (_wc, permission, requestingOrigin) => permission === 'media' && isAppUrl(requestingOrigin),
  );

  ses.setDisplayMediaRequestHandler((_request, callback) => {
    if (process.platform === 'linux') {
      callback(null); // Linux dùng parec ở main (spike C01).
      return;
    }
    desktopCapturer.getSources({ types: ['screen'] }).then(
      (sources) => {
        const first = sources[0];
        callback(first ? { video: first, audio: 'loopback' } : null);
      },
      () => callback(null),
    );
  });
}

/**
 * Mở CSDL mã hóa (ADR-005). Lỗi chỉ ghi mã lỗi, không ghi đường dẫn hay nội dung (NFR-OBS-001).
 * Cách báo lỗi cho người dùng làm ở C05 / C15. E2E dùng kho khóa giả để chạy được trên CI không có keyring.
 */
async function initStorage(): Promise<void> {
  const box: SecretBox = e2e ? new FakeSecretBox('e2e') : new ElectronSecretBox();
  try {
    storage = await openAppStorage(app.getPath('userData'), box);
    if (storage.protection === 'weak') logEvent('warn', 'storage:weak-protection');
    // FR-MEET-016: cuộc họp còn "Đang họp" từ lần chạy trước = app bị đóng đột ngột.
    if (storage.repos.meetings.markInterruptedOnStartup() > 0) logEvent('warn', 'meeting:interrupted-on-startup');
  } catch (e) {
    logEvent('error', `storage:${isStorageError(e) ? e.code : 'unknown'}`);
  }
}

/**
 * C05. E2E dùng bộ kiểm tra key giả và Claude Code giả (`TRANSLATE_APP_FAKE_CLAUDE=ready|missing|logged-out`, mặc định ready),
 * không gọi Soniox hay chạy `claude` thật.
 */
function createSetupService(): SetupService {
  const fakeClaude = process.env['TRANSLATE_APP_FAKE_CLAUDE'];
  const runner = !e2e
    ? createCommandRunner()
    : fakeCommandRunner(fakeClaude === 'missing' || fakeClaude === 'logged-out' ? fakeClaude : 'ready');
  return new SetupService({
    settings: storage?.repos.settings ?? null,
    storage: !storage ? 'error' : storage.protection === 'weak' ? 'weak' : 'ok',
    keyChecker: e2e ? new FakeSonioxKeyChecker() : new HttpSonioxKeyChecker(),
    checkClaudeCode: () => checkClaudeCode(runner),
  });
}

function createAudioService(): AudioCaptureService {
  const probe: MediaAccessProbe = {
    getMediaAccessStatus: (type) =>
      e2e || process.platform === 'linux' ? 'granted' : systemPreferences.getMediaAccessStatus(type),
    askForMediaAccess: (type) =>
      process.platform === 'darwin' ? systemPreferences.askForMediaAccess(type) : Promise.resolve(true),
  };
  const service = new AudioCaptureService({
    platform: process.platform,
    checkPermissions: async (mode) =>
      checkCapturePermissions({
        mode,
        platform: process.platform,
        probe,
        linuxToolAvailable: process.platform !== 'linux' || (await isParecAvailable()),
      }),
    createLinuxSystemSource: () => new LinuxSystemSource(),
    writeFile: async (path, data) => {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
    },
    recordingsDir: join(app.getPath('userData'), 'debug-recordings'),
    now: () => new Date(),
  });
  service.on('level', (e) => sendEvent(mainWindow?.webContents, 'audio:level', e));
  service.on('device-lost', (e) => sendEvent(mainWindow?.webContents, 'audio:device-lost', e));
  return service;
}

/**
 * C07. E2E dùng FakeStt đọc kịch bản JSON ở `TRANSLATE_APP_FAKE_STT` (không gọi Soniox). Bản thật tạo
 * provider Soniox với key đã lưu mỗi lần mở phiên, để đổi key không phải khởi động lại app.
 */
function createSttFactory(setup: SetupService): () => SttProvider | null {
  if (e2e) {
    const path = process.env['TRANSLATE_APP_FAKE_STT'];
    const script = parseSttScript(path ? JSON.parse(readFileSync(path, 'utf8')) : { events: [] });
    const fake = new FakeSttProvider(script);
    // C09: `TRANSLATE_APP_FAKE_STT_OFFLINE=1` giả lập mất mạng (không mở được phiên nhận dạng).
    fake.offline = process.env['TRANSLATE_APP_FAKE_STT_OFFLINE'] === '1';
    return () => (setup.getSonioxKey() ? fake : null);
  }
  return () => {
    const apiKey = setup.getSonioxKey();
    return apiKey ? new SonioxSttProvider({ apiKey }) : null;
  };
}

/**
 * C19. E2E dùng Claude Code giả: `TRANSLATE_APP_FAKE_CLAUDE=missing|logged-out` thì lỗi tương ứng,
 * `TRANSLATE_APP_FAKE_VERIFY=quota` thì hết hạn mức; còn lại trả "ok", riêng câu có id chia hết cho 4 là "fixed".
 */
function createClaudeRunner(): ClaudeCodeRunner {
  if (!e2e) return createCliRunner();
  const mode = process.env['TRANSLATE_APP_FAKE_CLAUDE'];
  const verifyMode = process.env['TRANSLATE_APP_FAKE_VERIFY'];
  return new FakeClaudeCodeRunner((prompt) => {
    if (mode === 'missing') return 'not-installed';
    if (mode === 'logged-out') return 'not-logged-in';
    if (!prompt.startsWith('{')) return fakeMemo(prompt); // C12: memo nhận bản ghi dạng văn bản
    if (verifyMode === 'quota') return 'quota';
    const items = (JSON.parse(prompt) as { items: { id: number; src: string; translation: string }[] }).items;
    return verifyResultSchema.parse({
      results: items.map((i) =>
        i.translation === '' // câu chưa dịch / dịch lại (C09, C13)
          ? { id: i.id, status: 'fixed', translation: `Bản dịch lại: ${i.src}` }
          : i.id % 4 === 0
            ? { id: i.id, status: 'fixed', translation: `${i.translation} (đã sửa)` }
            : { id: i.id, status: 'ok', translation: i.translation },
      ),
    });
  }, 50);
}

/** C12: memo giả lấy mốc của câu đầu và câu quan trọng đầu tiên trong bản ghi để E2E bấm thử. */
function fakeMemo(transcript: string): unknown {
  const times = [...transcript.matchAll(/^\[([\d:]+)\]/gm)].map((m) => m[1] ?? '');
  // Câu quan trọng đầu tiên: lấy mốc và bản dịch (để E2E kiểm tra memo dùng nội dung đã sửa tay).
  const imp = /^\[([\d:]+)\] \[QUAN TRỌNG\] [^\n]*?(?: => ([^\n]*))?$/m.exec(transcript);
  const important = imp?.[1];
  return memoContentSchema.parse({
    summary: [{ text: `Cuộc họp có ${times.length} câu.`, source_times: times.slice(0, 1) }],
    decisions: important ? [{ text: `Chốt: ${imp?.[2] ?? 'câu quan trọng'}`, source_times: [important] }] : [],
    action_items: [{ owner: '', task: 'Gửi báo giá.', due: '', source_times: times.slice(1, 2) }],
    open_issues: [],
  });
}

/** E2E: bộ cập nhật giả (`TRANSLATE_APP_FAKE_UPDATE=available|none`), không gọi GitHub. */
class FakeUpdater implements UpdaterLike {
  autoDownload = true;
  autoInstallOnAppQuit = true;
  installed = false;
  private listeners = new Map<string, ((arg: unknown) => void)[]>();
  constructor(private readonly mode: string) {}
  on(event: string, listener: (arg: unknown) => void) {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }
  private fire(event: string, arg?: unknown) {
    for (const l of this.listeners.get(event) ?? []) l(arg);
  }
  async checkForUpdates() {
    this.fire(this.mode === 'available' ? 'update-available' : 'update-not-available', { version: '0.1.1' });
    return null;
  }
  async downloadUpdate() {
    this.fire('download-progress', { percent: 50 });
    this.fire('update-downloaded', { version: '0.1.1' });
    return [];
  }
  quitAndInstall() {
    this.installed = true;
  }
}

/**
 * C16: bản cài có `app-update.yml` (cấu hình publish GitHub) thì dùng electron-updater; bản chạy từ mã nguồn không cập nhật.
 */
function createUpdater(): { updater: UpdaterLike | null; releasePage: string | null } {
  const fake = process.env['TRANSLATE_APP_FAKE_UPDATE'];
  if (e2e) return { updater: fake ? new FakeUpdater(fake) : null, releasePage: null };
  const cfg = join(process.resourcesPath, 'app-update.yml');
  const yml = app.isPackaged && existsSync(cfg) ? readFileSync(cfg, 'utf8') : '';
  // Bản dựng không có nơi phát hành vẫn có app-update.yml nhưng thiếu `provider`: coi như không tự cập nhật.
  if (!/^provider:/m.test(yml)) return { updater: null, releasePage: null };
  autoUpdater.logger = null; // không ghi log (NFR-OBS-001)
  return { updater: autoUpdater as unknown as UpdaterLike, releasePage: releasePageFromConfig(yml) };
}

/** FR-MEET-018: đóng cửa sổ khi đang họp / tạm dừng thì hỏi Kết thúc cuộc họp hay Hủy. */
function guardWindowClose(win: BrowserWindow, sessions: MeetingSessionManager): void {
  let allowClose = false;
  win.on('close', (e) => {
    if (allowClose || !sessions.hasOpenMeeting()) return;
    e.preventDefault();
    const text = vi.meeting.closeDialog;
    void dialog
      .showMessageBox(win, {
        type: 'question',
        buttons: [text.end, text.cancel],
        defaultId: 1,
        cancelId: 1,
        title: text.title,
        message: text.message,
        detail: text.detail,
      })
      .then(async ({ response }) => {
        if (response !== 0) return;
        const id = sessions.currentMeetingId();
        if (id) await sessions.end(id);
        allowClose = true;
        win.close();
      });
  });
}

void app.whenReady().then(async () => {
  setupMediaPermissions();
  await initStorage();
  const audio = createAudioService();
  const setup = createSetupService();
  const storageState = !storage ? 'error' : storage.protection === 'weak' ? 'weak' : 'ok';
  const meetings = new MeetingSetupService({
    repos: storage?.repos ?? null,
    canStartMeeting: () => canStartMeeting(setup.sonioxStatus(), storageState),
  });
  const mini = new MiniWindowController({
    getMain: () => mainWindow,
    onChange: (open) => sendEvent(mainWindow?.webContents, 'mini:state', { open }),
    isAppUrl,
  });
  // Sự kiện họp gửi cho cả cửa sổ chính và cửa sổ nhỏ (C11).
  const emitLive = (e: Parameters<typeof sendEvent<'meeting:live'>>[2]) => {
    sendEvent(mainWindow?.webContents, 'meeting:live', e);
    sendEvent(mini.window?.webContents, 'meeting:live', e);
    // Cuộc họp kết thúc → đóng cửa sổ nhỏ, về cửa sổ chính.
    if (e.type === 'state' && e.meeting.status === 'ended') mini.close();
  };
  const claudeRunner = createClaudeRunner();
  const verify = storage
    ? new VerifyQueue({
        repos: storage.repos,
        runner: claudeRunner,
        emit: emitLive,
        setTimer: (fn, ms) => setTimeout(fn, ms),
        clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
      })
    : null;
  const memo = storage
    ? new MemoService({
        repos: storage.repos,
        runner: claudeRunner,
        emit: (view) => sendEvent(mainWindow?.webContents, 'memo:update', view),
        durationMs: (id) => sessions.elapsedMs(id),
        // FR-TRN-016, 022: dịch bù phần âm thanh lúc mất mạng, rồi kiểm tra bù, rồi mới tạo memo.
        beforeGenerate: async (id) => {
          await sessions.whenCaughtUp(id);
          await verify?.finish(id);
        },
        writeClipboard: (text) => clipboard.writeText(text),
      })
    : null;
  const sessions = new MeetingSessionManager({
    repos: storage?.repos ?? null,
    audio,
    createProvider: createSttFactory(setup),
    emit: emitLive,
    now: () => Date.now(),
    onTranslated: (id) => verify?.notify(id),
    onEnded: (id) => void memo?.onMeetingEnded(id),
  });
  const content = new MeetingContentService({
    repos: storage?.repos ?? null,
    elapsedMs: (id) => sessions.elapsedMs(id),
  });
  const history = new HistoryService({
    repos: storage?.repos ?? null,
    durationMs: (id) => sessions.elapsedMs(id),
    forget: (id) => sessions.forget(id),
  });
  const e2eExportDir = e2e ? process.env['TRANSLATE_APP_EXPORT_DIR'] : undefined;
  const e2eImportFile = e2e ? process.env['TRANSLATE_APP_IMPORT_FILE'] : undefined;
  const exporter = new ExportService({
    repos: storage?.repos ?? null,
    memo,
    durationMs: (id) => sessions.elapsedMs(id),
    chooseFile: async (defaultName) => {
      // E2E: không mở hộp thoại hệ thống, lưu thẳng vào thư mục chỉ định.
      if (e2eExportDir) return join(e2eExportDir, defaultName);
      const opts = {
        title: SAVE_DIALOG_TEXT.title,
        defaultPath: join(app.getPath('documents'), defaultName),
        filters: [{ name: SAVE_DIALOG_TEXT.filter, extensions: ['docx'] }],
      };
      const r = mainWindow ? await dialog.showSaveDialog(mainWindow, opts) : await dialog.showSaveDialog(opts);
      return r.canceled || !r.filePath ? null : r.filePath;
    },
    writeFile: (path, data) => writeFile(path, data),
  });
  const glossaries = new GlossaryService({
    repos: storage?.repos ?? null,
    onChanged: (gid) => {
      // FR-GLO-008: bộ đang dùng trong cuộc họp đang mở → câu sau dùng từ điển mới.
      const mid = sessions.currentMeetingId();
      if (mid && storage?.repos.glossaries.listMeetingGlossaryIds(mid).includes(gid)) void sessions.refreshGlossary();
    },
    chooseSave: async (defaultName) => {
      if (e2eExportDir) return join(e2eExportDir, defaultName);
      const opts = {
        defaultPath: join(app.getPath('documents'), defaultName),
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      };
      const r = mainWindow ? await dialog.showSaveDialog(mainWindow, opts) : await dialog.showSaveDialog(opts);
      return r.canceled || !r.filePath ? null : r.filePath;
    },
    chooseOpen: async () => {
      if (e2eImportFile) return e2eImportFile;
      const opts = { properties: ['openFile' as const], filters: [{ name: 'Excel', extensions: ['xlsx'] }] };
      const r = mainWindow ? await dialog.showOpenDialog(mainWindow, opts) : await dialog.showOpenDialog(opts);
      return r.canceled ? null : (r.filePaths[0] ?? null);
    },
    writeFile: (path, data) => writeFile(path, data),
    readFile: (path) => readFile(path),
  });
  const sttFactory = createSttFactory(setup);
  const deviceCheck = new DeviceCheckService({
    recheckSavedKey: () => setup.recheckSavedKey(),
    checkClaudeCode: async () => (await setup.getStatus(true)).claudeCode,
    isOnline: () => (e2e ? process.env['TRANSLATE_APP_FAKE_STT_OFFLINE'] !== '1' : net.isOnline()),
    audio,
    createProvider: sttFactory,
    busy: () => sessions.currentMeetingId() !== null,
    emit: (e) => sendEvent(mainWindow?.webContents, 'device:test', e),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  });
  const { updater, releasePage } = createUpdater();
  const updates = new UpdateService({
    updater,
    currentVersion: app.getVersion(),
    // macOS chưa ký số Apple Developer ID: Squirrel.Mac không cài được → mở trang tải DMG mới (ADR-006).
    manualOnly: process.platform === 'darwin',
    releasePageUrl: releasePage,
    meetingOpen: () => sessions.hasOpenMeeting(),
    emit: (st) => sendEvent(mainWindow?.webContents, 'update:state', st),
    openExternal: (url) => void shell.openExternal(url),
  });
  const recordingsDir = join(app.getPath('userData'), 'debug-recordings');

  registerIpcHandlers(
    ipcMain,
    {
      'app:get-info': () =>
        readAppInfo({ getName: () => app.getName(), getVersion: () => app.getVersion(), platform: process.platform }),
      'audio:start': (req) => {
        if (!isCaptureMode(req?.mode)) throw new Error('Chế độ thu không hợp lệ');
        return audio.start({ mode: req.mode });
      },
      'audio:stop': async () => {
        await audio.stop();
        return undefined;
      },
      'audio:record': (req) => audio.record(clampRecordSeconds(req)),
      'audio:open-recordings-folder': async () => {
        await mkdir(recordingsDir, { recursive: true });
        await shell.openPath(recordingsDir);
        return undefined;
      },
      'audio:get-monitor-volume': async () => ({
        percent: process.platform === 'linux' ? await getMonitorVolumePercent() : null,
      }),
      'audio:set-monitor-volume-full': async () => ({
        percent: process.platform === 'linux' ? await setMonitorVolumeFull() : null,
      }),
      'setup:get-status': (req) => setup.getStatus(req?.refreshClaudeCode === true),
      'setup:save-soniox-key': (key) => setup.saveSonioxKey(key),
      'setup:delete-soniox-key': () => setup.deleteSonioxKey(),
      'setup:check-claude-code': async () => (await setup.getStatus(true)).claudeCode,
      'meeting:get-setup': () => meetings.getSetupInfo(),
      'meeting:check-glossaries': (ids) => meetings.findConflicts(ids),
      'meeting:create': (input) => meetings.create(input),
      'meeting:get-unfinished': () => meetings.unfinished(),
      'meeting:end': (id) => sessions.end(id),
      'meeting:open': (id) => sessions.open(id),
      'meeting:pause': (id) => sessions.pause(id),
      'meeting:resume': (id) => sessions.resume(id),
      'meeting:swap': (id) => sessions.swap(id),
      'meeting:change-source': (id, input) => sessions.changeSource(id, input),
      'meeting:list-segments': (id) => sessions.listSegments(id),
      'display:get-prefs': () => content.getPrefs(),
      'display:set-prefs': (prefs) => content.setPrefs(prefs),
      'segment:set-important': (id, important) => content.setImportant(id, important),
      'segment:set-speaker': (id, label) => content.setSpeaker(id, label),
      'speaker:list': (id) => content.listSpeakers(id),
      'speaker:rename': (id, label, name) => content.renameSpeaker(id, label, name),
      'note:list': (id) => content.listNotes(id),
      'note:add': (id, text) => content.addNote(id, text),
      'memo:get': (id) => memo?.get(id) ?? null,
      'memo:generate': (id, opts) => memo?.generate(id, opts) ?? null,
      'memo:save': (id, markdown) => memo?.save(id, markdown) ?? null,
      'memo:paste': (id, text) => memo?.paste(id, text) ?? null,
      'memo:copy-prompt': (id) => memo?.copyPrompt(id) ?? false,
      'history:list': (filter) => history.list(filter),
      'history:get': (id) => history.get(id),
      'history:update-info': (id, info) => history.updateInfo(id, info),
      'history:delete': (ids) => history.delete(ids),
      'segment:edit-text': (id, text) => history.editText(id, text),
      'segment:edit-translation': (id, text) => history.editTranslation(id, text),
      'export:docx': (id, options) => exporter.exportDocx(id, options),
      'glossary:list': () => glossaries.list(),
      'glossary:create': (name) => glossaries.create(name),
      'glossary:rename': (gid, name) => glossaries.rename(gid, name),
      'glossary:delete': (gid) => glossaries.delete(gid),
      'glossary:list-terms': (gid) => glossaries.listTerms(gid),
      'glossary:add-term': (gid, term) => glossaries.addTerm(gid, term),
      'glossary:update-term': (tid, term) => glossaries.updateTerm(tid, term),
      'glossary:delete-term': (tid) => glossaries.deleteTerm(tid),
      'glossary:save-template': () => glossaries.saveTemplate(),
      'glossary:export': (gid) => glossaries.exportGlossary(gid),
      'glossary:import': (gid) => glossaries.importInto(gid),
      'mini:open': () => (sessions.hasOpenMeeting() ? mini.open() : false),
      'mini:close': () => mini.close(),
      'mini:is-open': () => mini.isOpen(),
      'device:check-connections': () => deviceCheck.checkConnections(),
      'update:get-state': () => updates.get(),
      'update:check': () => updates.check(),
      'update:download': () => updates.download(),
      'update:install': () => updates.install(),
      'update:open-page': () => updates.openReleasePage(),
      'data:wipe-all': async () => {
        // FR-SYS-009 (macOS / Linux không có trình gỡ cài, TBD-13): xóa CSDL, khóa, bản ghi thử rồi khởi động lại.
        if (sessions.currentMeetingId() !== null) return { ok: false as const, reason: 'meeting' as const };
        await sessions.shutdown();
        storage?.close();
        storage = null;
        const base = app.getPath('userData');
        await rm(join(base, 'data'), { recursive: true, force: true });
        await rm(join(base, 'debug-recordings'), { recursive: true, force: true });
        app.relaunch();
        app.exit(0);
        return { ok: false as const, reason: 'meeting' as const }; // không tới đây
      },
      'device:start-test': (input) => deviceCheck.start(input),
      'device:stop-test': async () => {
        await deviceCheck.stop('user');
        return undefined;
      },
      'segment:retranslate': async (id) =>
        verify && typeof id === 'number' ? verify.retranslate(id) : { ok: false, code: 'not-found' as const },
    },
    {
      'audio:frame': (kind, pcm) => {
        const frame = toPcmFrame(pcm);
        if (isSourceKind(kind) && frame) audio.pushRendererFrame(kind, frame);
      },
      'audio:renderer-error': (kind, reason) => {
        if (isSourceKind(kind) && isRendererError(reason)) audio.reportRendererFailure(kind);
      },
    },
    // Chỉ nhận lời gọi từ cửa sổ chính và cửa sổ nhỏ của app (cùng trang, cùng preload).
    (event) =>
      (mainWindow !== null && event.sender.id === mainWindow.webContents.id) ||
      event.sender.id === mini.window?.webContents.id,
  );

  const openWindow = () => {
    mainWindow = createMainWindow();
    guardWindowClose(mainWindow, sessions);
    mainWindow.on('closed', () => {
      mainWindow = null;
      mini.close();
    });
  };
  openWindow();
  // FR-SYS-002: kiểm tra bản mới sau khi mở app (lỗi mạng chỉ hiện trong Cài đặt, không làm phiền).
  setTimeout(() => void updates.check(), e2e ? 500 : 5000).unref();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openWindow();
  });
  // Chốt các câu còn chờ trước khi đóng CSDL; trạng thái cuộc họp giữ nguyên để mở lại (FR-MEET-016).
  app.on('before-quit', () => void sessions.shutdown());
  app.on('will-quit', () => {
    storage?.close();
    storage = null;
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
