import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ExcelJS from 'exceljs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HEADERS, SHEET } from '../../src/main/glossary/glossary-excel';
import { GlossaryService } from '../../src/main/glossary/glossary-service';
import { buildSonioxConfig } from '../../src/main/providers/stt/soniox';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

let dir: string;
let db: Database;
let repos: Repositories;
let changed: number[];
let files: Map<string, Buffer>;
let svc: GlossaryService;

async function workbook(rows: string[][], headers: readonly string[] = HEADERS, sheet = SHEET): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheet);
  ws.addRow([...headers]);
  for (const r of rows) ws.addRow(r);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const term = (src: string, srcLang: 'vi-VN' | 'en-US' | 'ja-JP', tr: Partial<Record<'vi' | 'en' | 'ja', string>>) => ({
  src,
  srcLang,
  vi: tr.vi ?? '',
  en: tr.en ?? '',
  ja: tr.ja ?? '',
});

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-glossary-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
  changed = [];
  files = new Map();
  svc = new GlossaryService({
    repos,
    onChanged: (id) => changed.push(id),
    chooseSave: async (name) => join(dir, name),
    chooseOpen: async () => join(dir, 'in.xlsx'),
    writeFile: async (path, data) => {
      files.set(path, data);
    },
    readFile: async (path) => {
      const f = files.get(path);
      if (!f) throw new Error('ENOENT');
      return f;
    },
  });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function newSet(name = 'Dự án ABC') {
  const r = svc.create(name);
  if (!r.ok) throw new Error(r.reason);
  return r.glossary.id;
}

describe('AT-C10: từ điển thuật ngữ', () => {
  it('FR-GLO-001, 002: tên bộ bắt buộc, không trùng (không phân biệt dấu / hoa thường); đổi tên, xóa', () => {
    const id = newSet('Dự án ABC');
    expect(svc.create('  ')).toEqual({ ok: false, reason: 'empty' });
    expect(svc.create('du an abc')).toEqual({ ok: false, reason: 'duplicate' });
    const other = newSet('Khách XYZ');
    expect(svc.rename(other, 'DỰ ÁN ABC')).toEqual({ ok: false, reason: 'duplicate' });
    expect(svc.rename(id, 'Dự án ABC 2')).toMatchObject({ ok: true, glossary: { name: 'Dự án ABC 2' } });
    expect(svc.delete(other)).toBe(true);
    expect(svc.list().map((g) => g.name)).toEqual(['Dự án ABC 2']);
  });

  it('FR-GLO-003..005: thêm, sửa, xóa thuật ngữ; trùng cùng ngôn ngữ (không phân biệt hoa thường) thì không lưu', () => {
    const id = newSet();
    const a = svc.addTerm(id, term('見積', 'ja-JP', { vi: 'báo giá', en: 'quotation' }));
    expect(a).toMatchObject({ ok: true, term: { src: '見積', vi: 'báo giá', en: 'quotation', ja: null } });
    expect(svc.addTerm(id, term('Kick-off', 'en-US', { vi: 'họp khởi động' }))).toMatchObject({ ok: true });
    expect(svc.addTerm(id, term('kick-off', 'en-US', { vi: 'khởi động' }))).toEqual({ ok: false, reason: 'duplicate' });
    expect(svc.addTerm(id, term('kick-off', 'vi-VN', { en: 'kick-off' }))).toMatchObject({ ok: true }); // khác ngôn ngữ
    expect(svc.addTerm(id, term('nghiệm thu', 'vi-VN', { vi: 'chỉ có cột cùng ngôn ngữ' }))).toEqual({
      ok: false,
      reason: 'invalid',
    });
    const tid = a.ok ? a.term.id : 0;
    expect(svc.updateTerm(tid, term('見積', 'ja-JP', { vi: 'báo giá (sửa)' }))).toMatchObject({
      ok: true,
      term: { vi: 'báo giá (sửa)', en: null },
    });
    expect(svc.deleteTerm(tid)).toBe(true);
    expect(svc.listTerms(id).map((t) => t.src)).toEqual(['Kick-off', 'kick-off']); // NOCASE, rồi theo id
    expect(changed.length).toBeGreaterThan(0); // FR-GLO-008: báo để mở lại phiên nhận dạng
  });

  it('AT-C10, FR-GLO-010, 011: file có 3 dòng lỗi → báo đúng 3 dòng kèm lý do, nhập các dòng còn lại', async () => {
    const id = newSet();
    svc.addTerm(id, term('予算', 'ja-JP', { vi: 'ngân sách' }));
    const data = await workbook([
      ['見積', 'ja', 'báo giá', 'quotation', ''], // dòng 2: hợp lệ
      ['', 'ja', 'x', '', ''], // dòng 3: thiếu thuật ngữ gốc
      ['nghiệm thu', 'vi', '', 'acceptance', ''], // dòng 4: hợp lệ
      ['', '', '', '', ''], // dòng 5: trống, bỏ qua không báo
      ['テスト', 'jp', 'kiểm thử', '', ''], // dòng 6: sai mã ngôn ngữ
      ['予算', 'JA', 'ngân sách', '', ''], // dòng 7: trùng thuật ngữ đã có
      ['Go-live', 'en', 'vận hành chính thức', '', ''], // dòng 8: hợp lệ
    ]);
    const r = await svc.importBuffer(id, data);
    expect(r).toEqual({
      ok: true,
      added: 3,
      errors: [
        { row: 3, reason: 'missing-src' },
        { row: 6, reason: 'bad-lang' },
        { row: 7, reason: 'duplicate' },
      ],
    });
    expect(
      svc
        .listTerms(id)
        .map((t) => t.src)
        .sort(),
    ).toEqual(['Go-live', 'nghiệm thu', '予算', '見積'].sort());
  });

  it('FR-GLO-011: sai mẫu (đổi tiêu đề) → không nhập dòng nào; file hỏng → báo không đọc được', async () => {
    const id = newSet();
    const bad = await workbook([['見積', 'ja', 'báo giá', '', '']], ['Term', 'Lang', 'vi', 'en', 'ja']);
    expect(await svc.importBuffer(id, bad)).toEqual({ ok: false, reason: 'bad-template' });
    expect(await svc.importBuffer(id, Buffer.from('không phải excel'))).toEqual({ ok: false, reason: 'unreadable' });
    expect(svc.listTerms(id)).toEqual([]);
  });

  it('AT-C10, FR-GLO-009, 012: xuất rồi nhập lại vào bộ mới ra cùng dữ liệu; file mẫu nhập được (0 dòng)', async () => {
    const a = newSet('Bộ A');
    svc.addTerm(a, term('見積', 'ja-JP', { vi: 'báo giá', en: 'quotation' }));
    svc.addTerm(a, term('nghiệm thu', 'vi-VN', { en: 'acceptance', ja: '検収' }));
    svc.addTerm(a, term('Go-live', 'en-US', { vi: 'vận hành chính thức' }));
    const out = await svc.exportGlossary(a);
    expect(out).toEqual({ ok: true, fileName: 'Bộ A.xlsx' });
    files.set(join(dir, 'in.xlsx'), files.get(join(dir, 'Bộ A.xlsx')) ?? Buffer.alloc(0));
    const b = newSet('Bộ B');
    expect(await svc.importInto(b)).toEqual({ ok: true, added: 3, errors: [] });
    const strip = (id: number) =>
      svc.listTerms(id).map(({ src, srcLang, vi, en, ja }) => ({ src, srcLang, vi, en, ja }));
    expect(strip(b)).toEqual(strip(a));

    expect(await svc.saveTemplate()).toEqual({ ok: true, fileName: 'Mau tu dien.xlsx' });
    expect(await svc.importBuffer(b, files.get(join(dir, 'Mau tu dien.xlsx')) ?? Buffer.alloc(0))).toEqual({
      ok: true,
      added: 0,
      errors: [],
    });
  });

  it('NFR-ACC-005: cách dịch cố định gửi Soniox qua context.translation_terms', () => {
    const cfg = buildSonioxConfig(
      {
        languages: ['ja-JP', 'vi-VN'],
        phraseList: ['見積'],
        translationTerms: [{ source: '見積', target: 'báo giá' }],
      },
      true,
    );
    expect(cfg['context']).toEqual({ terms: ['見積'], translation_terms: [{ source: '見積', target: 'báo giá' }] });
  });
});
