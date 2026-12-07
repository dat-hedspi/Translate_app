import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { openEncryptedDatabase } from '../../src/main/storage/database';
import { loadOrCreateDbKey } from '../../src/main/storage/db-key';
import { isStorageError } from '../../src/main/storage/errors';
import { openAppStorage, STORAGE_FILES, type AppStorage } from '../../src/main/storage';
import { FakeSecretBox } from '../../src/main/storage/secret-box';

const dirs: string[] = [];
const opened: AppStorage[] = [];
function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'ta-sec-'));
  dirs.push(d);
  return d;
}
async function open(dir: string, box: FakeSecretBox): Promise<AppStorage> {
  const s = await openAppStorage(dir, box);
  opened.push(s);
  return s;
}
afterEach(() => {
  for (const s of opened.splice(0)) if (s.db.open) s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const SECRET_TEXT = 'Hợp đồng bí mật với khách 機密の契約';

function seed(s: AppStorage): void {
  const m = s.repos.meetings.create({ name: 'Họp thử', sourceLang: 'ja-JP', targetLang: 'vi-VN', audioMode: 'mic' });
  s.repos.segments.insertFinal({
    meetingId: m.id,
    tStartMs: 0,
    tEndMs: 1000,
    sourceChannel: 'mic',
    speakerLabel: '1',
    lang: 'ja-JP',
    text: SECRET_TEXT,
  });
}

async function expectStorageError(p: Promise<unknown> | (() => unknown), code: string): Promise<void> {
  try {
    await (typeof p === 'function' ? p() : p);
  } catch (e) {
    expect(isStorageError(e) ? e.code : e).toBe(code);
    return;
  }
  throw new Error(`Không ném lỗi ${code}`);
}

describe('AT-C04 / NFR-SEC-001: CSDL mã hóa, gắn với tài khoản hệ điều hành', () => {
  it('NFR-SEC-001: file CSDL và WAL không chứa văn bản gốc, không có header SQLite rõ', async () => {
    const dir = tempDir();
    const s = await open(dir, new FakeSecretBox('tài khoản A'));
    seed(s);
    const dbFile = join(dir, STORAGE_FILES.dir, STORAGE_FILES.db);
    const files = [dbFile, `${dbFile}-wal`].filter(existsSync);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const raw = readFileSync(f);
      expect(raw.includes(Buffer.from(SECRET_TEXT, 'utf8'))).toBe(false);
      expect(raw.includes(Buffer.from('機密', 'utf8'))).toBe(false);
    }
    expect(readFileSync(dbFile).subarray(0, 15).toString('latin1')).not.toBe('SQLite format 3');
  });

  it('NFR-SEC-001: chép thư mục dữ liệu sang tài khoản khác → không mở được (key-unreadable)', async () => {
    const dir = tempDir();
    const s = await open(dir, new FakeSecretBox('tài khoản A'));
    seed(s);
    s.close();
    const other = tempDir();
    cpSync(join(dir, STORAGE_FILES.dir), join(other, STORAGE_FILES.dir), { recursive: true });
    await expectStorageError(openAppStorage(other, new FakeSecretBox('tài khoản B')), 'key-unreadable');
  });

  it('NFR-SEC-001: mở file CSDL đã chép bằng khóa khác → wrong-key', async () => {
    const dir = tempDir();
    const s = await open(dir, new FakeSecretBox('tài khoản A'));
    seed(s);
    s.close();
    const copy = join(tempDir(), 'copy.db');
    cpSync(join(dir, STORAGE_FILES.dir, STORAGE_FILES.db), copy);
    await expectStorageError(() => openEncryptedDatabase(copy, randomBytes(32)), 'wrong-key');
  });

  it('mở lại cùng tài khoản đọc được dữ liệu cũ', async () => {
    const dir = tempDir();
    const box = new FakeSecretBox('tài khoản A');
    const s = await open(dir, box);
    seed(s);
    s.close();
    const again = await open(dir, box);
    const [m] = again.repos.meetings.list();
    expect(m && again.repos.segments.listByMeeting(m.id)[0]?.text).toBe(SECRET_TEXT);
  });

  it('khóa CSDL được lưu ở dạng đã bọc, không phải hex rõ', async () => {
    const dir = tempDir();
    const box = new FakeSecretBox('tài khoản A');
    const keyFile = join(dir, 'db.key');
    const key = await loadOrCreateDbKey(box, keyFile, join(dir, 'app.db'));
    expect(key.length).toBe(32);
    const stored = readFileSync(keyFile);
    expect(stored.toString('latin1')).not.toContain(key.toString('hex'));
    expect((await loadOrCreateDbKey(box, keyFile, join(dir, 'app.db'))).equals(key)).toBe(true);
  });

  it('mất file khóa khi đã có CSDL → key-missing, không tự tạo khóa mới', async () => {
    const dir = tempDir();
    const box = new FakeSecretBox('tài khoản A');
    const s = await open(dir, box);
    s.close();
    const keyFile = join(dir, STORAGE_FILES.dir, STORAGE_FILES.key);
    unlinkSync(keyFile);
    await expectStorageError(openAppStorage(dir, box), 'key-missing');
    expect(existsSync(keyFile)).toBe(false);
  });

  it('file khóa hỏng → key-unreadable', async () => {
    const dir = tempDir();
    const keyFile = join(dir, 'db.key');
    writeFileSync(keyFile, 'rác');
    await expectStorageError(loadOrCreateDbKey(new FakeSecretBox('A'), keyFile, join(dir, 'x.db')), 'key-unreadable');
  });

  it('hệ điều hành không cho mã hóa → encryption-unavailable', async () => {
    await expectStorageError(
      openAppStorage(tempDir(), new FakeSecretBox('A', { available: false })),
      'encryption-unavailable',
    );
  });

  it('báo mức bảo vệ yếu khi kho khóa chỉ là basic_text (Linux)', async () => {
    const s = await open(tempDir(), new FakeSecretBox('A', { weak: true }));
    expect(s.protection).toBe('weak');
  });
});
