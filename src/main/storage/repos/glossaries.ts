import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { SttLanguage } from '../../providers/stt/types';
import { StorageError } from '../errors';
import type { Glossary, Term, TermInput } from '../types';

interface TermRow {
  id: number;
  glossary_id: number;
  src: string;
  src_lang: string;
  vi: string | null;
  en: string | null;
  ja: string | null;
  created_at: number;
  updated_at: number;
}

function toTerm(r: TermRow): Term {
  return {
    id: r.id,
    glossaryId: r.glossary_id,
    src: r.src,
    srcLang: r.src_lang as SttLanguage,
    vi: r.vi,
    en: r.en,
    ja: r.ja,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const LANG_COLUMN = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' } as const satisfies Record<SttLanguage, string>;

function clean(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}

/**
 * Chuẩn hóa và kiểm tra thuật ngữ (FR-GLO-003): có thuật ngữ gốc, và có cách dịch sang ít nhất một
 * trong hai ngôn ngữ còn lại. Cột trùng ngôn ngữ gốc bị bỏ qua.
 */
export function normalizeTerm(input: TermInput): Required<TermInput> {
  const src = clean(input.src);
  const t = { src: src ?? '', srcLang: input.srcLang, vi: clean(input.vi), en: clean(input.en), ja: clean(input.ja) };
  t[LANG_COLUMN[input.srcLang]] = null;
  if (!src || (t.vi ?? t.en ?? t.ja) === null) throw new StorageError('invalid-term');
  return t;
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Error && 'code' in e && e.code === 'SQLITE_CONSTRAINT_UNIQUE';
}

/** Bộ từ điển và thuật ngữ (FR-GLO-001..008). */
export class GlossaryRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  create(name: string): Glossary {
    const t = this.now();
    const id = this.db
      .prepare('INSERT INTO glossaries (name, created_at, updated_at) VALUES (?, ?, ?)')
      .run(name.trim(), t, t).lastInsertRowid;
    return this.require(Number(id));
  }

  rename(id: number, name: string): Glossary {
    const r = this.db
      .prepare('UPDATE glossaries SET name = ?, updated_at = ? WHERE id = ?')
      .run(name.trim(), this.now(), id);
    if (r.changes === 0) throw new StorageError('not-found');
    return this.require(id);
  }

  /** Xóa bộ cùng thuật ngữ của bộ; cuộc họp đã dùng bộ này chỉ mất liên kết (FR-GLO-002). */
  delete(id: number): void {
    this.db.prepare('DELETE FROM glossaries WHERE id = ?').run(id);
  }

  list(): Glossary[] {
    const rows = this.db.prepare('SELECT * FROM glossaries ORDER BY name COLLATE NOCASE, id').all() as {
      id: number;
      name: string;
      created_at: number;
      updated_at: number;
    }[];
    return rows.map((r) => ({ id: r.id, name: r.name, createdAt: r.created_at, updatedAt: r.updated_at }));
  }

  get(id: number): Glossary | null {
    return this.list().find((g) => g.id === id) ?? null;
  }

  /** Thêm thuật ngữ; trùng thuật ngữ gốc cùng ngôn ngữ trong bộ thì báo `duplicate-term` (FR-GLO-005). */
  addTerm(glossaryId: number, input: TermInput): Term {
    const t = normalizeTerm(input);
    const now = this.now();
    try {
      const id = this.db
        .prepare(
          `INSERT INTO terms (glossary_id, src, src_lang, vi, en, ja, created_at, updated_at)
           VALUES (@glossaryId, @src, @srcLang, @vi, @en, @ja, @now, @now)`,
        )
        .run({ glossaryId, ...t, now }).lastInsertRowid;
      return this.requireTerm(Number(id));
    } catch (e) {
      if (isUniqueViolation(e)) throw new StorageError('duplicate-term');
      throw e;
    }
  }

  updateTerm(id: number, input: TermInput): Term {
    const t = normalizeTerm(input);
    try {
      const r = this.db
        .prepare(
          'UPDATE terms SET src = @src, src_lang = @srcLang, vi = @vi, en = @en, ja = @ja, updated_at = @now WHERE id = @id',
        )
        .run({ id, ...t, now: this.now() });
      if (r.changes === 0) throw new StorageError('not-found');
    } catch (e) {
      if (isUniqueViolation(e)) throw new StorageError('duplicate-term');
      throw e;
    }
    return this.requireTerm(id);
  }

  getTerm(id: number): Term | null {
    const row = this.db.prepare('SELECT * FROM terms WHERE id = ?').get(id) as TermRow | undefined;
    return row ? toTerm(row) : null;
  }

  /** Nhập nhiều thuật ngữ trong một giao dịch (nhập Excel, FR-GLO-010). */
  addTerms(glossaryId: number, inputs: readonly TermInput[]): number {
    return this.db.transaction(() => inputs.reduce((n, t) => (this.addTerm(glossaryId, t), n + 1), 0))();
  }

  deleteTerm(id: number): void {
    this.db.prepare('DELETE FROM terms WHERE id = ?').run(id);
  }

  listTerms(glossaryId: number): Term[] {
    return (
      this.db
        .prepare('SELECT * FROM terms WHERE glossary_id = ? ORDER BY src COLLATE NOCASE, id')
        .all(glossaryId) as TermRow[]
    ).map(toTerm);
  }

  /** Bộ từ điển áp dụng cho cuộc họp, theo thứ tự người dùng chọn (FR-GLO-006, 007). */
  setMeetingGlossaries(meetingId: string, glossaryIds: readonly number[]): void {
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM meeting_glossaries WHERE meeting_id = ?').run(meetingId);
      const ins = this.db.prepare(
        'INSERT INTO meeting_glossaries (meeting_id, glossary_id, position) VALUES (?, ?, ?)',
      );
      [...new Set(glossaryIds)].forEach((gid, i) => ins.run(meetingId, gid, i));
    })();
  }

  listMeetingGlossaryIds(meetingId: string): number[] {
    const rows = this.db
      .prepare('SELECT glossary_id FROM meeting_glossaries WHERE meeting_id = ? ORDER BY position')
      .all(meetingId) as { glossary_id: number }[];
    return rows.map((r) => r.glossary_id);
  }

  private require(id: number): Glossary {
    const g = this.get(id);
    if (!g) throw new StorageError('not-found');
    return g;
  }

  private requireTerm(id: number): Term {
    const row = this.db.prepare('SELECT * FROM terms WHERE id = ?').get(id) as TermRow | undefined;
    if (!row) throw new StorageError('not-found');
    return toTerm(row);
  }
}
