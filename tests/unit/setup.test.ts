import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { canStartMeeting, maskKey } from '@shared/setup';
import { createRepositories, openAppStorage, STORAGE_FILES, type AppStorage } from '../../src/main/storage';
import { openEncryptedDatabase } from '../../src/main/storage/database';
import { FakeSecretBox } from '../../src/main/storage/secret-box';
import { SetupService, SONIOX_KEY_SETTING } from '../../src/main/setup/setup-service';
import {
  FakeSonioxKeyChecker,
  HttpSonioxKeyChecker,
  redactKey,
  SONIOX_MODELS_URL,
} from '../../src/main/setup/soniox-key-checker';
import {
  checkClaudeCode,
  claudeSearchPath,
  fakeCommandRunner,
  type CommandRunner,
} from '../../src/main/setup/claude-code-status';

const VALID_KEY = 'valid-0123456789abcdef-KEY9';
const BAD_KEY = 'wrong-fedcba9876543210-BAD1';

const READY = () => Promise.resolve({ state: 'ready' as const, version: '2.1.333' });

const dirs: string[] = [];
const opened: AppStorage[] = [];
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'ta-setup-'));
  dirs.push(d);
  return d;
}

function memoryService(checker = new FakeSonioxKeyChecker()) {
  const db = openEncryptedDatabase(join(tempDir(), 'app.db'), randomBytes(32));
  dbs.push(db);
  const repos = createRepositories(db);
  const service = new SetupService({
    settings: repos.settings,
    storage: 'ok',
    keyChecker: checker,
    checkClaudeCode: READY,
  });
  return { db, repos, service, checker };
}

const dbs: { close(): void; open: boolean }[] = [];
afterEach(() => {
  for (const db of dbs.splice(0)) if (db.open) db.close();
  vi.restoreAllMocks();
  for (const s of opened.splice(0)) if (s.db.open) s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('AT-C05: key Soniox', () => {
  it('FR-CFG-002: key bị Soniox từ chối thì không lưu và trả lý do', async () => {
    const { service, repos } = memoryService();
    const r = await service.saveSonioxKey(BAD_KEY);
    expect(r).toEqual({ ok: false, reason: 'invalid', detail: expect.stringContaining('401') });
    expect(repos.settings.get(SONIOX_KEY_SETTING, z.unknown())).toBeUndefined();
    expect(service.sonioxStatus()).toEqual({ state: 'missing', last4: null });
  });

  it('FR-CFG-002: key sai không ghi đè key đúng đã lưu', async () => {
    const { service } = memoryService();
    await service.saveSonioxKey(VALID_KEY);
    await service.saveSonioxKey(BAD_KEY);
    expect(service.getSonioxKey()).toBe(VALID_KEY);
  });

  it('FR-CFG-001, 003: key hợp lệ được lưu, ra ngoài chỉ còn 4 ký tự cuối', async () => {
    const { service } = memoryService();
    const r = await service.saveSonioxKey(`  ${VALID_KEY}\n`);
    expect(r).toEqual({ ok: true, status: { state: 'valid', last4: 'KEY9' } });
    expect(JSON.stringify(r)).not.toContain('0123456789abcdef');
    expect(service.getSonioxKey()).toBe(VALID_KEY);
    expect(maskKey('KEY9')).toBe('••••••••KEY9');
  });

  it('FR-CFG-001: không kết nối được Soniox thì lưu ở trạng thái "chưa kiểm tra được"', async () => {
    const { service } = memoryService();
    const r = await service.saveSonioxKey('offline-key-ABCD');
    expect(r).toEqual({ ok: true, status: { state: 'unverified', last4: 'ABCD' } });
  });

  it('key trống, có khoảng trắng ở giữa, hoặc không phải chuỗi thì báo lỗi, không gọi Soniox', async () => {
    const { service, checker } = memoryService();
    for (const bad of ['', '   ', 'ab cd', 42, null, 'x'.repeat(600)]) {
      expect(await service.saveSonioxKey(bad)).toEqual({ ok: false, reason: 'empty' });
    }
    expect(checker.checked).toEqual([]);
  });

  it('FR-CFG-004: xóa key thì lần bắt đầu họp sau không còn key', async () => {
    const { service } = memoryService();
    await service.saveSonioxKey(VALID_KEY);
    expect(service.deleteSonioxKey()).toEqual({ state: 'missing', last4: null });
    expect(service.getSonioxKey()).toBeNull();
  });

  it('CSDL không mở được thì không lưu và báo lỗi lưu trữ', async () => {
    const checker = new FakeSonioxKeyChecker();
    const service = new SetupService({ settings: null, storage: 'error', keyChecker: checker, checkClaudeCode: READY });
    expect(await service.saveSonioxKey(VALID_KEY)).toEqual({ ok: false, reason: 'storage' });
    expect((await service.getStatus()).canStartMeeting).toBe(false);
  });

  it('NFR-SEC-002: key lưu trong CSDL mã hóa, file trên đĩa không chứa key', async () => {
    const dir = tempDir();
    const storage = await openAppStorage(dir, new FakeSecretBox('tài khoản A'));
    opened.push(storage);
    const service = new SetupService({
      settings: storage.repos.settings,
      storage: 'ok',
      keyChecker: new FakeSonioxKeyChecker(),
      checkClaudeCode: READY,
    });
    await service.saveSonioxKey(VALID_KEY);
    const dataDir = join(dir, STORAGE_FILES.dir);
    const check = () => {
      for (const f of readdirSync(dataDir)) {
        const bytes = readFileSync(join(dataDir, f));
        expect(bytes.includes(Buffer.from('0123456789abcdef'))).toBe(false);
      }
    };
    check(); // khi đang mở (có WAL)
    storage.close();
    check();
    expect(existsSync(join(dataDir, STORAGE_FILES.db))).toBe(true);

    // Mở lại bằng đúng tài khoản thì đọc được key.
    const again = await openAppStorage(dir, new FakeSecretBox('tài khoản A'));
    opened.push(again);
    const service2 = new SetupService({
      settings: again.repos.settings,
      storage: 'ok',
      keyChecker: new FakeSonioxKeyChecker(),
      checkClaudeCode: READY,
    });
    expect(service2.getSonioxKey()).toBe(VALID_KEY);
  });

  it('NFR-SEC-002: lưu, kiểm tra, xóa key không ghi key ra log (stdout, stderr, console)', async () => {
    const out: string[] = [];
    const capture = (chunk: unknown) => {
      out.push(String(chunk));
      return true;
    };
    vi.spyOn(process.stdout, 'write').mockImplementation(capture);
    vi.spyOn(process.stderr, 'write').mockImplementation(capture);
    for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, m).mockImplementation((...a: unknown[]) => void out.push(a.map(String).join(' ')));
    }
    const { service } = memoryService();
    await service.saveSonioxKey(BAD_KEY);
    await service.saveSonioxKey(VALID_KEY);
    await service.saveSonioxKey('offline-secret-XYZW');
    await service.getStatus(true);
    service.deleteSonioxKey();
    vi.restoreAllMocks();
    const all = out.join('\n');
    for (const secret of ['0123456789abcdef', 'fedcba9876543210', 'offline-secret']) expect(all).not.toContain(secret);
  });
});

describe('FR-CFG-001: HttpSonioxKeyChecker (fetch giả, không gọi mạng)', () => {
  const res = (status: number, body: unknown) =>
    Promise.resolve({ status, text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body)) });

  it('gọi GET /v1/models với header Bearer; 200 → hợp lệ', async () => {
    const fetchImpl = vi.fn(() => res(200, { models: [] }));
    expect(await new HttpSonioxKeyChecker(fetchImpl).check('k-1')).toEqual({ result: 'valid' });
    expect(fetchImpl).toHaveBeenCalledWith(SONIOX_MODELS_URL, {
      headers: { Authorization: 'Bearer k-1' },
      signal: expect.any(AbortSignal),
    });
  });

  it('401 → không hợp lệ, kèm lý do Soniox trả về, đã che key nếu dịch vụ lặp lại key', async () => {
    const body = { status_code: 401, error_type: 'unauthenticated', message: 'Incorrect API key provided: sk-SECRET' };
    const r = await new HttpSonioxKeyChecker(() => res(401, body)).check('sk-SECRET');
    expect(r).toEqual({ result: 'invalid', detail: '401 · unauthenticated · Incorrect API key provided: ••••' });
  });

  it('403 → không hợp lệ; thân không phải JSON thì chỉ báo mã', async () => {
    expect(await new HttpSonioxKeyChecker(() => res(403, '<html>')).check('k')).toEqual({
      result: 'invalid',
      detail: '403',
    });
  });

  it('mất mạng, hết thời gian chờ, lỗi máy chủ → chưa kiểm tra được', async () => {
    expect(await new HttpSonioxKeyChecker(() => Promise.reject(new Error('ENOTFOUND'))).check('k')).toEqual({
      result: 'unreachable',
    });
    expect(await new HttpSonioxKeyChecker(() => res(503, {})).check('k')).toEqual({ result: 'unreachable' });
  });

  it('redactKey bỏ mọi lần xuất hiện của key', () => {
    expect(redactKey('a KEY b KEY', 'KEY')).toBe('a •••• b ••••');
    expect(redactKey('abc', '')).toBe('abc');
  });
});

describe('FR-CFG-007: trạng thái Claude Code', () => {
  it('chưa cài (không tìm thấy lệnh)', async () => {
    expect(await checkClaudeCode(fakeCommandRunner('missing'))).toEqual({ state: 'not-installed', version: null });
  });

  it('đã cài, đã đăng nhập; đọc phiên bản', async () => {
    expect(await checkClaudeCode(fakeCommandRunner('ready'))).toEqual({ state: 'ready', version: '2.1.333' });
  });

  it('đã cài, chưa đăng nhập (auth status thoát mã 1, loggedIn=false)', async () => {
    expect(await checkClaudeCode(fakeCommandRunner('logged-out'))).toEqual({
      state: 'not-logged-in',
      version: '2.1.333',
    });
  });

  it('chỉ đọc loggedIn; email, tổ chức trong JSON không đi ra ngoài', async () => {
    const run: CommandRunner = (_c, args) =>
      Promise.resolve(
        args[0] === '--version'
          ? { exitCode: 0, stdout: '2.1.333 (Claude Code)' }
          : { exitCode: 0, stdout: JSON.stringify({ loggedIn: true, email: 'a@b.c', orgName: 'Org' }) },
      );
    const status = await checkClaudeCode(run);
    expect(status).toEqual({ state: 'ready', version: '2.1.333' });
    expect(JSON.stringify(status)).not.toContain('a@b.c');
  });

  it('bản cũ chưa có `auth status` (thoát mã 1, không phải JSON) → lỗi, không báo nhầm là chưa đăng nhập', async () => {
    const run: CommandRunner = (_c, args) =>
      Promise.resolve(
        args[0] === '--version' ? { exitCode: 0, stdout: '1.0.0' } : { exitCode: 1, stdout: 'Unknown command' },
      );
    expect(await checkClaudeCode(run)).toEqual({ state: 'error', version: '1.0.0' });
  });

  it('thêm thư mục cài đặt thường gặp vào PATH (app mở từ Dock/menu không có PATH của shell)', () => {
    const p = claudeSearchPath({ PATH: '/usr/bin' }, 'darwin', '/Users/u').split(':');
    expect(p[0]).toBe('/usr/bin');
    expect(p).toContain('/Users/u/.local/bin');
    expect(p).toContain('/opt/homebrew/bin');
  });

  it('Windows: PATH nối bằng ";" và đường dẫn kiểu Windows, dù test chạy trên máy nào', () => {
    const p = claudeSearchPath(
      { PATH: 'C:\\Windows', APPDATA: 'C:\\Users\\u\\AppData\\Roaming' },
      'win32',
      'C:\\Users\\u',
    ).split(';');
    expect(p[0]).toBe('C:\\Windows');
    expect(p).toContain('C:\\Users\\u\\.local\\bin');
    expect(p).toContain('C:\\Users\\u\\AppData\\Roaming\\npm');
  });

  it('getStatus dùng lại kết quả cũ, chỉ chạy lại khi được yêu cầu', async () => {
    const check = vi.fn(READY);
    const service = new SetupService({
      settings: null,
      storage: 'ok',
      keyChecker: new FakeSonioxKeyChecker(),
      checkClaudeCode: check,
    });
    await service.getStatus();
    await service.getStatus();
    expect(check).toHaveBeenCalledTimes(1);
    await service.getStatus(true);
    expect(check).toHaveBeenCalledTimes(2);
  });
});

describe('FR-CFG-005: điều kiện bắt đầu họp', () => {
  it('thiếu key Soniox hoặc CSDL lỗi thì chặn; key chưa kiểm tra được hoặc kho khóa yếu thì vẫn cho', () => {
    expect(canStartMeeting({ state: 'missing', last4: null }, 'ok')).toBe(false);
    expect(canStartMeeting({ state: 'valid', last4: 'abcd' }, 'error')).toBe(false);
    expect(canStartMeeting({ state: 'valid', last4: 'abcd' }, 'ok')).toBe(true);
    expect(canStartMeeting({ state: 'unverified', last4: 'abcd' }, 'weak')).toBe(true);
  });

  it('thiếu Claude Code không chặn cuộc họp (FR-TRN-021)', async () => {
    const { repos } = memoryService();
    const service = new SetupService({
      settings: repos.settings,
      storage: 'ok',
      keyChecker: new FakeSonioxKeyChecker(),
      checkClaudeCode: () => Promise.resolve({ state: 'not-installed', version: null }),
    });
    expect((await service.getStatus()).canStartMeeting).toBe(false);
    await service.saveSonioxKey(VALID_KEY);
    const status = await service.getStatus();
    expect(status.claudeCode.state).toBe('not-installed');
    expect(status.canStartMeeting).toBe(true);
  });
});
