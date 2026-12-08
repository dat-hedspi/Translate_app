/**
 * C10: quản lý từ điển thuật ngữ (FR-GLO-001..005, 008..012).
 * - Tên bộ không trùng (không phân biệt hoa thường, dấu); xóa bộ không ảnh hưởng bản ghi đã có.
 * - Thuật ngữ trùng trong cùng bộ, cùng ngôn ngữ gốc (không phân biệt hoa thường) → báo trùng, không lưu.
 * - Sửa từ điển đang dùng trong cuộc họp đang mở → `onChanged` (mở lại phiên nhận dạng, FR-GLO-008).
 * - Nhập Excel: dòng hợp lệ được thêm trong một giao dịch; dòng lỗi báo số dòng và lý do; sai mẫu thì không nhập gì.
 */
import { basename } from 'node:path';
import { z } from 'zod';
import type { FileResult, GlossaryInfo, GlossaryResult, ImportResult, TermResult, TermView } from '@shared/glossary';
import { STT_LANGUAGES, type SttLanguage } from '../providers/stt/types';
import type { Repositories } from '../storage';
import { isStorageError } from '../storage';
import type { Glossary, Term } from '../storage/types';
import { fold } from '../meeting/history';
import { exportBuffer, parseImport, templateBuffer } from './glossary-excel';

const MAX_NAME = 100;
const MAX_TERM = 300;
const id = z.number().int().positive();
const nameSchema = z.string().max(MAX_NAME);
const termSchema = z.object({
  src: z.string().max(MAX_TERM),
  srcLang: z.enum(STT_LANGUAGES),
  vi: z.string().max(MAX_TERM),
  en: z.string().max(MAX_TERM),
  ja: z.string().max(MAX_TERM),
});

export interface GlossaryDeps {
  repos: Repositories | null;
  /** Bộ từ điển vừa đổi nội dung (FR-GLO-008). */
  onChanged(glossaryId: number): void;
  chooseSave(defaultName: string): Promise<string | null>;
  chooseOpen(): Promise<string | null>;
  writeFile(path: string, data: Buffer): Promise<void>;
  readFile(path: string): Promise<Buffer>;
}

function toView(t: Term): TermView {
  return { id: t.id, glossaryId: t.glossaryId, src: t.src, srcLang: t.srcLang, vi: t.vi, en: t.en, ja: t.ja };
}

export class GlossaryService {
  constructor(private readonly deps: GlossaryDeps) {}

  list(): GlossaryInfo[] {
    const repos = this.deps.repos;
    return repos ? repos.glossaries.list().map((g) => this.info(g)) : [];
  }

  /** FR-GLO-001. */
  create(name: unknown): GlossaryResult {
    const repos = this.deps.repos;
    const n = this.cleanName(name);
    if (!repos) return { ok: false, reason: 'not-found' };
    if (n === null) return { ok: false, reason: 'empty' };
    if (this.nameTaken(n, null)) return { ok: false, reason: 'duplicate' };
    return { ok: true, glossary: this.info(repos.glossaries.create(n)) };
  }

  /** FR-GLO-002. */
  rename(gid: unknown, name: unknown): GlossaryResult {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    const n = this.cleanName(name);
    if (!repos || !g.success || !repos.glossaries.get(g.data)) return { ok: false, reason: 'not-found' };
    if (n === null) return { ok: false, reason: 'empty' };
    if (this.nameTaken(n, g.data)) return { ok: false, reason: 'duplicate' };
    return { ok: true, glossary: this.info(repos.glossaries.rename(g.data, n)) };
  }

  /** FR-GLO-002 (đã xác nhận ở renderer). */
  delete(gid: unknown): boolean {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    if (!repos || !g.success || !repos.glossaries.get(g.data)) return false;
    this.deps.onChanged(g.data);
    repos.glossaries.delete(g.data);
    return true;
  }

  listTerms(gid: unknown): TermView[] {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    return repos && g.success && repos.glossaries.get(g.data) ? repos.glossaries.listTerms(g.data).map(toView) : [];
  }

  /** FR-GLO-003, 005. */
  addTerm(gid: unknown, input: unknown): TermResult {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    const t = termSchema.safeParse(input);
    if (!repos || !g.success || !repos.glossaries.get(g.data)) return { ok: false, reason: 'not-found' };
    if (!t.success) return { ok: false, reason: 'invalid' };
    if (this.termExists(g.data, t.data.src, t.data.srcLang, null)) return { ok: false, reason: 'duplicate' };
    return this.guard(() => repos.glossaries.addTerm(g.data, t.data), g.data);
  }

  /** FR-GLO-004, 005. */
  updateTerm(termId: unknown, input: unknown): TermResult {
    const repos = this.deps.repos;
    const tid = id.safeParse(termId);
    const t = termSchema.safeParse(input);
    const current = tid.success ? repos?.glossaries.getTerm(tid.data) : null;
    if (!repos || !current) return { ok: false, reason: 'not-found' };
    if (!t.success) return { ok: false, reason: 'invalid' };
    if (this.termExists(current.glossaryId, t.data.src, t.data.srcLang, current.id)) {
      return { ok: false, reason: 'duplicate' };
    }
    return this.guard(() => repos.glossaries.updateTerm(current.id, t.data), current.glossaryId);
  }

  /** FR-GLO-004. */
  deleteTerm(termId: unknown): boolean {
    const repos = this.deps.repos;
    const tid = id.safeParse(termId);
    const current = tid.success ? repos?.glossaries.getTerm(tid.data) : null;
    if (!repos || !current) return false;
    repos.glossaries.deleteTerm(current.id);
    this.deps.onChanged(current.glossaryId);
    return true;
  }

  /** FR-GLO-009. */
  async saveTemplate(): Promise<FileResult> {
    return this.saveFile('Mau tu dien.xlsx', await templateBuffer());
  }

  /** FR-GLO-012. */
  async exportGlossary(gid: unknown): Promise<FileResult> {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    const glossary = repos && g.success ? repos.glossaries.get(g.data) : null;
    if (!repos || !glossary) return { ok: false, reason: 'not-found' };
    const data = await exportBuffer(repos.glossaries.listTerms(glossary.id));
    return this.saveFile(`${safeName(glossary.name)}.xlsx`, data);
  }

  /** FR-GLO-010, 011. */
  async importInto(gid: unknown): Promise<ImportResult> {
    const repos = this.deps.repos;
    const g = id.safeParse(gid);
    if (!repos || !g.success || !repos.glossaries.get(g.data)) return { ok: false, reason: 'not-found' };
    const path = await this.deps.chooseOpen();
    if (!path) return { ok: false, reason: 'canceled' };
    let data: Buffer;
    try {
      data = await this.deps.readFile(path);
    } catch {
      return { ok: false, reason: 'unreadable' };
    }
    return this.importBuffer(g.data, data);
  }

  /** Phần nhập sau khi đã đọc file (tách riêng để test). */
  async importBuffer(glossaryId: number, data: Buffer): Promise<ImportResult> {
    const repos = this.deps.repos;
    if (!repos) return { ok: false, reason: 'not-found' };
    const parsed = await parseImport(data, (src, lang) => this.termExists(glossaryId, src, lang, null));
    if (!parsed.ok) return parsed;
    repos.glossaries.addTerms(
      glossaryId,
      parsed.rows.map((r) => r.term),
    );
    if (parsed.rows.length > 0) this.deps.onChanged(glossaryId);
    return { ok: true, added: parsed.rows.length, errors: parsed.errors };
  }

  private async saveFile(defaultName: string, data: Buffer): Promise<FileResult> {
    const path = await this.deps.chooseSave(defaultName);
    if (!path) return { ok: false, reason: 'canceled' };
    try {
      await this.deps.writeFile(path, data);
    } catch {
      return { ok: false, reason: 'write-failed' };
    }
    return { ok: true, fileName: basename(path) };
  }

  private guard(fn: () => Term, glossaryId: number): TermResult {
    try {
      const term = fn();
      this.deps.onChanged(glossaryId);
      return { ok: true, term: toView(term) };
    } catch (e) {
      if (isStorageError(e) && e.code === 'duplicate-term') return { ok: false, reason: 'duplicate' };
      if (isStorageError(e) && e.code === 'invalid-term') return { ok: false, reason: 'invalid' };
      throw e;
    }
  }

  private info(g: Glossary): GlossaryInfo {
    return { id: g.id, name: g.name, termCount: this.deps.repos?.glossaries.listTerms(g.id).length ?? 0 };
  }

  private cleanName(name: unknown): string | null {
    const n = nameSchema.safeParse(name);
    const v = n.success ? n.data.trim() : '';
    return v ? v : null;
  }

  private nameTaken(name: string, except: number | null): boolean {
    const key = fold(name);
    return (this.deps.repos?.glossaries.list() ?? []).some((g) => g.id !== except && fold(g.name) === key);
  }

  private termExists(glossaryId: number, src: string, lang: SttLanguage, except: number | null): boolean {
    const key = src.trim().toLowerCase();
    return (this.deps.repos?.glossaries.listTerms(glossaryId) ?? []).some(
      (t) => t.id !== except && t.srcLang === lang && t.src.toLowerCase() === key,
    );
  }
}

function safeName(name: string): string {
  return (
    name
      .replace(/[<>:"/\\|?*]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 100) || 'tu-dien'
  );
}
