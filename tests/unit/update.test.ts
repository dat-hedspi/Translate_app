import { describe, expect, it } from 'vitest';
import type { UpdateState } from '@shared/update';
import { releasePageFromConfig, UpdateService, type UpdaterLike } from '../../src/main/update/update-service';

class Updater implements UpdaterLike {
  autoDownload = true;
  autoInstallOnAppQuit = true;
  installed = 0;
  next: 'available' | 'none' | 'offline' = 'available';
  failDownload = false;
  private ls = new Map<string, ((a: unknown) => void)[]>();
  on(e: string, l: (a: unknown) => void) {
    this.ls.set(e, [...(this.ls.get(e) ?? []), l]);
  }
  fire(e: string, a?: unknown) {
    for (const l of this.ls.get(e) ?? []) l(a);
  }
  async checkForUpdates() {
    if (this.next === 'offline') throw new Error('net::ERR_INTERNET_DISCONNECTED');
    this.fire(this.next === 'available' ? 'update-available' : 'update-not-available', { version: '0.2.0' });
    return null;
  }
  async downloadUpdate() {
    if (this.failDownload) throw new Error('sha512 checksum mismatch');
    this.fire('download-progress', { percent: 42.4 });
    this.fire('update-downloaded', { version: '0.2.0' });
    return [];
  }
  quitAndInstall() {
    this.installed++;
  }
}

function make(over: { manualOnly?: boolean; meeting?: boolean; updater?: Updater | null } = {}) {
  const updater = over.updater === undefined ? new Updater() : over.updater;
  const states: UpdateState[] = [];
  const opened: string[] = [];
  let meeting = over.meeting ?? false;
  const svc = new UpdateService({
    updater,
    currentVersion: '0.1.0',
    manualOnly: over.manualOnly ?? false,
    releasePageUrl: 'https://github.com/me/translate-app/releases/latest',
    meetingOpen: () => meeting,
    emit: (s) => states.push(s),
    openExternal: (u) => opened.push(u),
  });
  return { svc, updater, states, opened, setMeeting: (v: boolean) => (meeting = v) };
}

describe('AT-C16: cập nhật', () => {
  it('không tự tải, không tự cài khi thoát (FR-SYS-004)', () => {
    const { updater } = make();
    expect(updater?.autoDownload).toBe(false);
    expect(updater?.autoInstallOnAppQuit).toBe(false);
  });

  it('FR-SYS-002, 003: có bản mới → báo; tải → sẵn sàng; khởi động lại để cài', async () => {
    const { svc, updater, states } = make();
    expect((await svc.check()).phase).toBe('available');
    expect(svc.get().version).toBe('0.2.0');
    expect(await svc.download()).toEqual({ ok: true });
    expect(states.map((s) => s.phase)).toContain('downloading');
    expect(svc.get()).toMatchObject({ phase: 'ready', version: '0.2.0' });
    expect(svc.install()).toEqual({ ok: true });
    expect(updater?.installed).toBe(1);
  });

  it('FR-SYS-004: đang họp thì không tải, không cài', async () => {
    const { svc, updater, setMeeting } = make();
    await svc.check();
    setMeeting(true);
    expect(await svc.download()).toEqual({ ok: false, reason: 'meeting' });
    setMeeting(false);
    await svc.download();
    setMeeting(true);
    expect(svc.install()).toEqual({ ok: false, reason: 'meeting' });
    expect(updater?.installed).toBe(0);
  });

  it('FR-SYS-005: mất mạng / tải lỗi → báo lỗi, giữ bản hiện tại, thử lại được', async () => {
    const { svc, updater } = make();
    if (updater) updater.next = 'offline';
    expect(await svc.check()).toMatchObject({ phase: 'error', error: 'network' });
    if (updater) updater.next = 'available';
    await svc.check();
    if (updater) updater.failDownload = true;
    await svc.download();
    expect(svc.get()).toMatchObject({ phase: 'error', error: 'failed', version: '0.2.0' });
    expect(svc.install()).toEqual({ ok: false, reason: 'not-available' });
    if (updater) updater.failDownload = false;
    expect(await svc.download()).toEqual({ ok: true }); // thử lại
    expect(svc.get().phase).toBe('ready');
  });

  it('macOS chưa ký số: "tải" = mở trang phát hành; bản chạy từ mã nguồn: không hỗ trợ', async () => {
    const mac = make({ manualOnly: true });
    await mac.svc.check();
    expect(await mac.svc.download()).toEqual({ ok: true });
    expect(mac.opened).toEqual(['https://github.com/me/translate-app/releases/latest']);
    expect(mac.svc.get().phase).toBe('available');
    const dev = make({ updater: null });
    expect(dev.svc.get().phase).toBe('unsupported');
    expect((await dev.svc.check()).phase).toBe('unsupported');
  });

  it('đọc trang phát hành từ app-update.yml', () => {
    expect(releasePageFromConfig('owner: dat\nrepo: translate-app\nprovider: github\n')).toBe(
      'https://github.com/dat/translate-app/releases/latest',
    );
    expect(releasePageFromConfig('provider: generic\n')).toBeNull();
  });
});
