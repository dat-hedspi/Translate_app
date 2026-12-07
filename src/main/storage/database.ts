import DatabaseCtor, { type Database } from 'better-sqlite3-multiple-ciphers';
import { DB_KEY_BYTES } from './db-key';
import { StorageError } from './errors';
import { migrate } from './migrations';

export type { Database };

/**
 * Mở CSDL SQLite mã hóa (ADR-005): SQLCipher v4 qua SQLite3 Multiple Ciphers, khóa thô 32 byte
 * (không qua KDF vì khóa đã ngẫu nhiên). WAL + `synchronous = FULL`: mỗi câu chốt là một transaction
 * đã ghi xuống đĩa khi hàm trả về, nên tắt đột ngột chỉ mất câu đang ghi dở (NFR-REL-001).
 */
export function openEncryptedDatabase(file: string, key: Buffer): Database {
  if (key.length !== DB_KEY_BYTES) throw new StorageError('wrong-key');
  const db = new DatabaseCtor(file);
  try {
    db.pragma(`cipher = 'sqlcipher'`);
    db.pragma('legacy = 4');
    // Khóa ở dạng hex nên không có ký tự đặc biệt trong câu lệnh.
    db.pragma(`key = "x'${key.toString('hex')}'"`);
    try {
      db.prepare('SELECT count(*) FROM sqlite_master').get();
    } catch {
      throw new StorageError('wrong-key');
    }
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 5000');
    migrate(db);
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}
