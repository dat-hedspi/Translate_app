import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { StorageError } from './errors';
import type { SecretBox } from './secret-box';

export const DB_KEY_BYTES = 32;

/**
 * Khóa CSDL (ADR-005): 32 byte ngẫu nhiên sinh lần đầu, lưu trong `keyFile` dưới dạng đã bọc bằng
 * kho khóa hệ điều hành. Chép CSDL + file khóa sang máy/tài khoản khác thì không mở được (NFR-SEC-001).
 *
 * Không bao giờ tự sinh khóa mới khi đã có CSDL: làm vậy sẽ mất quyền đọc dữ liệu cũ.
 */
export async function loadOrCreateDbKey(box: SecretBox, keyFile: string, dbFile: string): Promise<Buffer> {
  if (!(await box.isAvailable())) throw new StorageError('encryption-unavailable');

  if (!existsSync(keyFile)) {
    if (existsSync(dbFile)) throw new StorageError('key-missing');
    const key = randomBytes(DB_KEY_BYTES);
    await writeAtomic(keyFile, await box.encrypt(key.toString('hex')));
    return key;
  }

  let opened: { value: string; shouldReEncrypt: boolean };
  try {
    opened = await box.decrypt(await readFile(keyFile));
  } catch {
    throw new StorageError('key-unreadable');
  }
  if (!/^[0-9a-f]{64}$/.test(opened.value)) throw new StorageError('key-unreadable');
  if (opened.shouldReEncrypt) await writeAtomic(keyFile, await box.encrypt(opened.value));
  return Buffer.from(opened.value, 'hex');
}

/** Ghi file tạm rồi đổi tên, để tắt máy giữa chừng không để lại file khóa hỏng. */
async function writeAtomic(file: string, data: Buffer): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await writeFile(tmp, data, { mode: 0o600 });
  await rename(tmp, file);
}
