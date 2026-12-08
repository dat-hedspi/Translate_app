/**
 * C16 (ADR-006): kiểm tra và cài bản cập nhật qua GitHub Releases bằng electron-updater.
 * - FR-SYS-002: khởi động có mạng → kiểm tra, báo nếu có bản mới (không tự tải).
 * - FR-SYS-003: người dùng chọn Cập nhật → tải → khởi động lại để cài; dữ liệu ở thư mục người dùng nên giữ nguyên.
 * - FR-SYS-004: đang họp / tạm dừng thì không tải xong rồi cài, không khởi động lại.
 * - FR-SYS-005: lỗi thì giữ bản hiện tại, báo lỗi. Không tự cài khi thoát app.
 * - macOS chưa ký số (ADR-006): không tự cài được → nút mở trang tải bản mới.
 */
import type { UpdateActionResult, UpdateState } from '@shared/update';

export interface UpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  checkForUpdates(): Promise<unknown>;
  downloadUpdate(): Promise<unknown>;
  quitAndInstall(): void;
  on(event: string, listener: (arg: unknown) => void): unknown;
}

export interface UpdateDeps {
  /** null = không hỗ trợ (chạy từ mã nguồn, thiếu cấu hình phát hành). */
  updater: UpdaterLike | null;
  currentVersion: string;
  manualOnly: boolean;
  releasePageUrl: string | null;
  meetingOpen(): boolean;
  emit(state: UpdateState): void;
  openExternal(url: string): void;
}

const versionOf = (info: unknown): string | null =>
  typeof info === 'object' && info !== null && typeof (info as { version?: unknown }).version === 'string'
    ? (info as { version: string }).version
    : null;

const isNetwork = (err: unknown) =>
  /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|net::ERR_|network/i.test(
    err instanceof Error ? err.message : String(err),
  );

export class UpdateService {
  private state: UpdateState;

  constructor(private readonly deps: UpdateDeps) {
    this.state = {
      phase: deps.updater ? 'idle' : 'unsupported',
      current: deps.currentVersion,
      version: null,
      percent: null,
      manualOnly: deps.manualOnly,
      error: null,
    };
    const u = deps.updater;
    if (!u) return;
    u.autoDownload = false;
    u.autoInstallOnAppQuit = false; // chỉ cài khi người dùng chọn (FR-SYS-004)
    u.on('update-available', (info) => this.set({ phase: 'available', version: versionOf(info), error: null }));
    u.on('update-not-available', () => this.set({ phase: 'none', error: null }));
    u.on('download-progress', (p) => {
      const percent = typeof p === 'object' && p !== null ? Number((p as { percent?: unknown }).percent) : NaN;
      this.set({ phase: 'downloading', percent: Number.isFinite(percent) ? Math.round(percent) : null });
    });
    u.on('update-downloaded', (info) => this.set({ phase: 'ready', version: versionOf(info) ?? this.state.version }));
    u.on('error', (err) => this.set({ phase: 'error', error: isNetwork(err) ? 'network' : 'failed' }));
  }

  get(): UpdateState {
    return this.state;
  }

  /** FR-SYS-002. */
  async check(): Promise<UpdateState> {
    const u = this.deps.updater;
    if (!u || ['checking', 'downloading', 'ready'].includes(this.state.phase)) return this.state;
    this.set({ phase: 'checking', error: null });
    try {
      await u.checkForUpdates();
    } catch (e) {
      this.set({ phase: 'error', error: isNetwork(e) ? 'network' : 'failed' });
    }
    if (this.state.phase === 'checking') this.set({ phase: 'none' });
    return this.state;
  }

  /** FR-SYS-003, 004: tải bản mới (macOS chưa ký: mở trang tải). */
  async download(): Promise<UpdateActionResult> {
    const u = this.deps.updater;
    if (!u || (this.state.phase !== 'available' && this.state.phase !== 'error') || !this.state.version) {
      return { ok: false, reason: 'not-available' };
    }
    if (this.deps.manualOnly) {
      if (this.deps.releasePageUrl) this.deps.openExternal(this.deps.releasePageUrl);
      return { ok: true };
    }
    if (this.deps.meetingOpen()) return { ok: false, reason: 'meeting' };
    this.set({ phase: 'downloading', percent: 0, error: null });
    try {
      await u.downloadUpdate();
    } catch (e) {
      this.set({ phase: 'error', error: isNetwork(e) ? 'network' : 'failed' }); // FR-SYS-005: giữ bản hiện tại
    }
    return { ok: true };
  }

  /** FR-SYS-003, 004: khởi động lại để cài bản đã tải. */
  install(): UpdateActionResult {
    const u = this.deps.updater;
    if (!u || this.state.phase !== 'ready') return { ok: false, reason: 'not-available' };
    if (this.deps.meetingOpen()) return { ok: false, reason: 'meeting' };
    u.quitAndInstall();
    return { ok: true };
  }

  openReleasePage(): boolean {
    if (!this.deps.releasePageUrl) return false;
    this.deps.openExternal(this.deps.releasePageUrl);
    return true;
  }

  private set(patch: Partial<UpdateState>): void {
    this.state = { ...this.state, ...patch };
    this.deps.emit(this.state);
  }
}

/** Đọc owner / repo từ `app-update.yml` (electron-builder sinh ra khi có cấu hình publish GitHub). */
export function releasePageFromConfig(yml: string): string | null {
  const owner = /^owner:\s*(\S+)/m.exec(yml)?.[1];
  const repo = /^repo:\s*(\S+)/m.exec(yml)?.[1];
  return owner && repo ? `https://github.com/${owner}/${repo}/releases/latest` : null;
}
