import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { z } from 'zod';

/**
 * Cài đặt dạng khóa → JSON, nằm trong CSDL mã hóa (API key ở C05 cũng lưu ở đây: NFR-SEC-002).
 * Đọc luôn qua schema zod; giá trị hỏng hoặc sai kiểu được coi như chưa đặt.
 */
export class SettingsRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  get<S extends z.ZodType>(key: string, schema: S): z.infer<S> | undefined {
    const row = this.db.prepare('SELECT value_json FROM settings WHERE key = ?').get(key) as
      { value_json: string } | undefined;
    if (!row) return undefined;
    let raw: unknown;
    try {
      raw = JSON.parse(row.value_json);
    } catch {
      return undefined;
    }
    const parsed = schema.safeParse(raw);
    return parsed.success ? parsed.data : undefined;
  }

  set(key: string, value: unknown): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
      )
      .run(key, JSON.stringify(value), this.now());
  }

  delete(key: string): void {
    this.db.prepare('DELETE FROM settings WHERE key = ?').run(key);
  }
}
