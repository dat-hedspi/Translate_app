/**
 * M-EXPORT (C14): dựng file Word (.docx) bằng thư viện `docx` (ADR-001). FR-EXP-003, 004; NFR-L10N-001.
 * - Đầu file: tên, ngày giờ, thời lượng, khách hàng, người tham gia, chủ đề, ngôn ngữ nguồn → đích.
 * - Memo: lấy markdown memo (bỏ phần đầu memo vì đã có ở đầu file), `##` → tiêu đề, `- ` → gạch đầu dòng, `**` → đậm.
 * - Bản ghi: bảng Giờ | Người nói | Lời gốc | Bản dịch; câu quan trọng in đậm và tô nền; ghi chú tay chèn theo mốc thời gian.
 * - Font: Arial cho chữ Latin / tiếng Việt, font Nhật cho chữ Đông Á; câu tiếng Nhật gắn ngôn ngữ ja-JP để Word chọn đúng glyph.
 */
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { formatClock } from '@shared/memo';
import vi from '../../renderer/i18n/vi.json';
import { formatDateTime, formatDuration, speakerNamer } from '../meeting/memo-format';
import type { Meeting, Note, Segment, Speaker } from '../storage/types';

const t = vi.export.doc;
const LATIN_FONT = 'Arial';
/** Có trên Windows (Yu Gothic); Word / LibreOffice tự thay bằng font Nhật của máy nếu thiếu. */
const EAST_ASIA_FONT = 'Yu Gothic';
const IMPORTANT_FILL = 'FFF4CC';
const NOTE_FILL = 'EEF2F7';
const HEAD_FILL = 'DCE3EC';

export interface DocxInput {
  meeting: Meeting;
  durationMs: number;
  segments: readonly Segment[];
  speakers: readonly Speaker[];
  notes: readonly Note[];
  /** null = không xuất memo. */
  memoMarkdown: string | null;
  transcript: boolean;
}

const isJa = (lang: string | null) => lang?.toLowerCase().startsWith('ja') ?? false;

function run(text: string, opts: { bold?: boolean; italics?: boolean; ja?: boolean } = {}): TextRun {
  return new TextRun({
    text,
    bold: opts.bold ?? false,
    italics: opts.italics ?? false,
    ...(opts.ja
      ? { language: { eastAsia: 'ja-JP' }, font: { ascii: LATIN_FONT, eastAsia: EAST_ASIA_FONT, hint: 'eastAsia' } }
      : {}),
  });
}

/** `**đậm**` trong một dòng memo. */
function inline(text: string): TextRun[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter((p) => p !== '')
    .map((p) =>
      p.startsWith('**') && p.endsWith('**') && p.length > 4 ? run(p.slice(2, -2), { bold: true }) : run(p),
    );
}

/** Bỏ phần đầu memo (tên, ngày giờ…) vì đầu file đã có; memo người dùng tự viết không có `##` thì giữ nguyên. */
export function memoBody(markdown: string): string {
  const i = markdown.search(/^##\s/m);
  return i > 0 ? markdown.slice(i) : markdown;
}

function memoParagraphs(markdown: string): Paragraph[] {
  const out: Paragraph[] = [];
  for (const raw of memoBody(markdown).split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h?.[2] !== undefined) {
      out.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: inline(h[2]) }));
    } else if (/^-\s+/.test(line)) {
      out.push(new Paragraph({ bullet: { level: 0 }, children: inline(line.replace(/^-\s+/, '')) }));
    } else {
      out.push(new Paragraph({ children: inline(line) }));
    }
  }
  return out;
}

function cell(children: TextRun[], opts: { width: number; fill?: string; span?: number }): TableCell {
  return new TableCell({
    width: { size: opts.width, type: WidthType.PERCENTAGE },
    ...(opts.span ? { columnSpan: opts.span } : {}),
    ...(opts.fill ? { shading: { fill: opts.fill, type: ShadingType.CLEAR, color: 'auto' } } : {}),
    children: [new Paragraph({ children })],
  });
}

const WIDTHS = [9, 15, 38, 38];

function transcriptTable(input: DocxInput): Table {
  const name = speakerNamer(input.speakers);
  const header = new TableRow({
    tableHeader: true,
    children: [t.time, t.speaker, t.source, t.translation].map((h, i) =>
      cell([run(h, { bold: true })], { width: WIDTHS[i] ?? 25, fill: HEAD_FILL }),
    ),
  });
  type Item = { at: number; order: number; row: TableRow };
  const items: Item[] = input.segments.map((s, i) => {
    const fill = s.important ? IMPORTANT_FILL : undefined;
    const bold = s.important;
    const src = s.textEdited ?? s.text;
    const tr = s.translationEdited ?? s.translation;
    const edited = s.textEdited !== null || s.translationEdited !== null;
    const speaker = name(s.speakerLabel) + (s.important ? ` · ${t.important}` : '');
    return {
      at: s.tStartMs,
      order: i,
      row: new TableRow({
        children: [
          cell([run(formatClock(s.tStartMs), { bold })], { width: WIDTHS[0] ?? 9, ...(fill ? { fill } : {}) }),
          cell([run(speaker, { bold })], { width: WIDTHS[1] ?? 15, ...(fill ? { fill } : {}) }),
          cell([run(src, { bold, ja: isJa(s.lang) })], { width: WIDTHS[2] ?? 38, ...(fill ? { fill } : {}) }),
          cell(
            [
              ...(tr
                ? [run(tr, { bold })]
                : [run(s.translationState === 'skipped' ? '' : t.notTranslated, { italics: true })]),
              ...(edited ? [run(` (${t.edited})`, { italics: true })] : []),
            ],
            { width: WIDTHS[3] ?? 38, ...(fill ? { fill } : {}) },
          ),
        ],
      }),
    };
  });
  // Ghi chú đứng sau các câu cùng mốc.
  input.notes.forEach((n, i) =>
    items.push({
      at: n.tMs,
      order: input.segments.length + i,
      row: new TableRow({
        children: [
          cell([run(formatClock(n.tMs), { italics: true })], { width: WIDTHS[0] ?? 9, fill: NOTE_FILL }),
          cell([run(`${t.note}: `, { bold: true, italics: true }), run(n.text, { italics: true })], {
            width: 91,
            fill: NOTE_FILL,
            span: 3,
          }),
        ],
      }),
    }),
  );
  items.sort((a, b) => a.at - b.at || a.order - b.order);
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [header, ...items.map((x) => x.row)] });
}

function infoParagraphs(input: DocxInput): Paragraph[] {
  const m = input.meeting;
  const h = vi.memo.header;
  const value = (v: string | null) => (v?.trim() ? v.trim() : vi.memo.notProvided);
  const line = (label: string, v: string) => new Paragraph({ children: [run(`${label}: `, { bold: true }), run(v)] });
  return [
    line(h.dateTime, formatDateTime(m.startedAt ?? m.createdAt)),
    line(h.duration, formatDuration(input.durationMs)),
    line(h.customer, value(m.customer)),
    line(h.participants, value(m.participants)),
    line(h.topic, value(m.topic)),
    line(t.languages, `${vi.lang[m.sourceLang].name} → ${vi.lang[m.targetLang].name}`),
  ];
}

export function buildDocument(input: DocxInput): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.LEFT, children: [run(input.meeting.name)] }),
    new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(t.info)] }),
    ...infoParagraphs(input),
  ];
  if (input.memoMarkdown !== null) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(t.memo)] }));
    children.push(...memoParagraphs(input.memoMarkdown));
  }
  if (input.transcript) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [run(t.transcript)] }));
    children.push(
      input.segments.length || input.notes.length
        ? transcriptTable(input)
        : new Paragraph({ children: [run(t.noSegments, { italics: true })] }),
    );
  }
  return new Document({
    creator: vi.app.title,
    title: input.meeting.name,
    styles: {
      default: {
        document: {
          run: {
            font: { ascii: LATIN_FONT, hAnsi: LATIN_FONT, cs: LATIN_FONT, eastAsia: EAST_ASIA_FONT },
            size: 21,
            language: { value: 'vi-VN', eastAsia: 'ja-JP' },
          },
        },
      },
    },
    sections: [{ children }],
  });
}

export function buildDocx(input: DocxInput): Promise<Buffer> {
  return Packer.toBuffer(buildDocument(input));
}
