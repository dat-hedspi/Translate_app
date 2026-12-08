/**
 * C10: file Excel từ điển (FR-GLO-009..012). Một mẫu dùng chung cho nhập và xuất:
 * trang "Tu dien", hàng 1 là tiêu đề cố định, mỗi hàng sau là một thuật ngữ.
 * Sai tiêu đề (sai mẫu) thì không nhập dòng nào; dòng lỗi được bỏ qua và báo kèm số dòng, lý do.
 */
import ExcelJS from 'exceljs';
import type { ImportRowError } from '@shared/glossary';
import type { SttLanguage } from '../providers/stt/types';
import type { TermInput } from '../storage/types';

export const SHEET = 'Tu dien';
export const HEADERS = [
  'Thuật ngữ gốc',
  'Ngôn ngữ gốc (vi / en / ja)',
  'Tiếng Việt',
  'Tiếng Anh',
  'Tiếng Nhật',
] as const;
const LANGS: Record<string, SttLanguage> = { vi: 'vi-VN', en: 'en-US', ja: 'ja-JP' };
const CODE: Record<SttLanguage, string> = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' };
const COLUMN = { 'vi-VN': 'vi', 'en-US': 'en', 'ja-JP': 'ja' } as const;

function sheetFor(rows: TermInput[]): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(SHEET);
  ws.columns = HEADERS.map((h, i) => ({ header: h, width: i === 1 ? 26 : 32 }));
  ws.getRow(1).font = { bold: true };
  for (const t of rows) ws.addRow([t.src, CODE[t.srcLang], t.vi ?? '', t.en ?? '', t.ja ?? '']);
  const help = wb.addWorksheet('Huong dan');
  help.columns = [{ width: 100 }];
  for (const line of [
    'Cách điền trang "Tu dien" (không đổi tên trang và hàng tiêu đề):',
    '- Thuật ngữ gốc: từ / cụm từ như người nói sẽ nói, vd 見積, kick-off, nghiệm thu.',
    '- Ngôn ngữ gốc: vi, en hoặc ja.',
    '- Tiếng Việt / Tiếng Anh / Tiếng Nhật: cách dịch cố định. Cần ít nhất một cột khác ngôn ngữ gốc.',
    '- Ví dụ: 見積 | ja | báo giá | quotation |',
  ]) {
    help.addRow([line]);
  }
  return wb;
}

export async function templateBuffer(): Promise<Buffer> {
  return Buffer.from(await sheetFor([]).xlsx.writeBuffer());
}

export async function exportBuffer(terms: TermInput[]): Promise<Buffer> {
  return Buffer.from(await sheetFor(terms).xlsx.writeBuffer());
}

export type ParsedImport =
  | { ok: true; rows: { row: number; term: TermInput }[]; errors: { row: number; reason: ImportRowError }[] }
  | { ok: false; reason: 'bad-template' | 'unreadable' };

const text = (v: ExcelJS.Cell) => v.text.trim();

/** Đọc file; kiểm trùng trong chính file và với `exists` (thuật ngữ đã có trong bộ). */
export async function parseImport(
  data: Buffer,
  exists: (src: string, lang: SttLanguage) => boolean,
): Promise<ParsedImport> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(data as unknown as ArrayBuffer);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const ws = wb.getWorksheet(SHEET) ?? wb.worksheets[0];
  if (!ws) return { ok: false, reason: 'bad-template' };
  const header = ws.getRow(1);
  if (HEADERS.some((h, i) => text(header.getCell(i + 1)) !== h)) return { ok: false, reason: 'bad-template' };

  const rows: { row: number; term: TermInput }[] = [];
  const errors: { row: number; reason: ImportRowError }[] = [];
  const seen = new Set<string>();
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const cells = [1, 2, 3, 4, 5].map((c) => text(r.getCell(c)));
    if (cells.every((c) => c === '')) return; // dòng trống
    const [src = '', langRaw = '', vi = '', en = '', ja = ''] = cells;
    const lang = LANGS[langRaw.toLowerCase()];
    if (!src) return void errors.push({ row: n, reason: 'missing-src' });
    if (!lang) return void errors.push({ row: n, reason: 'bad-lang' });
    const tr = { vi, en, ja };
    tr[COLUMN[lang]] = '';
    if (!tr.vi && !tr.en && !tr.ja) return void errors.push({ row: n, reason: 'missing-translation' });
    const key = `${lang}\u0000${src.toLowerCase()}`;
    if (seen.has(key) || exists(src, lang)) return void errors.push({ row: n, reason: 'duplicate' });
    seen.add(key);
    rows.push({ row: n, term: { src, srcLang: lang, vi: tr.vi || null, en: tr.en || null, ja: tr.ja || null } });
  });
  return { ok: true, rows, errors };
}
