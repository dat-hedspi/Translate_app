/**
 * C12: schema memo Claude Code trả về (zod) và cách dựng bản ghi / markdown. Không import `?raw` để script chạy thật dùng được.
 * - FR-MEMO-002: phần đầu do app lấy từ CSDL, không nhờ Claude.
 * - FR-MEMO-003..005: 4 phần, việc cần làm có người phụ trách / việc / hạn ("chưa rõ"), phần trống "Không có".
 * - FR-MEMO-006, 008: bản ghi đánh dấu [QUAN TRỌNG], kèm ghi chú tay, dùng nội dung đã sửa tay.
 * - FR-MEMO-007: mỗi ý có mốc `[mm:ss]` để bấm nhảy tới câu.
 */
import { z } from 'zod';
import { formatClock, parseClock } from '@shared/memo';
import vi from '../../renderer/i18n/vi.json';
import type { Meeting, Note, Segment, Speaker } from '../storage/types';

const times = z.array(z.string());
const point = z.object({ text: z.string(), source_times: times });

export const memoContentSchema = z.object({
  summary: z.array(point),
  decisions: z.array(point),
  action_items: z.array(z.object({ owner: z.string(), task: z.string(), due: z.string(), source_times: times })),
  open_issues: z.array(point),
});
export type MemoContent = z.infer<typeof memoContentSchema>;

/** Nội dung cột `content_json` / `edited_json`. `markdown` dùng khi người dùng dán memo dạng văn bản hoặc sửa tay. */
export const storedMemoSchema = z.union([
  z.object({ version: z.literal(1), content: memoContentSchema }),
  z.object({ version: z.literal(1), markdown: z.string() }),
]);
export type StoredMemo = z.infer<typeof storedMemoSchema>;

const t = vi.memo;
const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

/** Tên hiển thị của nhãn người nói, giống màn hai khung: tên đã đặt, hoặc "Người nói N" theo thứ tự xuất hiện. */
export function speakerNamer(speakers: readonly Speaker[]): (label: string | null) => string {
  const index = new Map(speakers.map((s, i) => [s.label, i]));
  return (label) => {
    if (label === null) return vi.meeting.unknownSpeaker;
    const sp = speakers.find((s) => s.label === label);
    if (sp?.displayName) return sp.displayName;
    return fill(vi.meeting.speaker, { n: (index.get(label) ?? index.size) + 1 });
  };
}

export interface TranscriptInput {
  meeting: Meeting;
  segments: readonly Segment[];
  speakers: readonly Speaker[];
  notes: readonly Note[];
}

/** Dữ liệu gửi Claude (stdin) và cũng là phần "bản ghi" khi người dùng sao chép prompt (FR-MEMO-013). */
export function buildTranscript({ meeting, segments, speakers, notes }: TranscriptInput): string {
  const name = speakerNamer(speakers);
  const lines = [
    `# ${t.prompt.title}`,
    `${t.prompt.name}: ${meeting.name}`,
    `${t.prompt.topic}: ${meeting.topic ?? '-'}`,
    `${t.prompt.customer}: ${meeting.customer ?? '-'}`,
    `${t.prompt.participants}: ${meeting.participants ?? '-'}`,
    `${t.prompt.languages}: ${meeting.sourceLang} → ${meeting.targetLang}`,
    '',
    `## ${t.prompt.transcript}`,
  ];
  for (const s of segments) {
    const src = (s.textEdited ?? s.text).replace(/\s+/g, ' ').trim();
    const tr = (s.translationEdited ?? s.translation)?.replace(/\s+/g, ' ').trim();
    const mark = s.important ? `[${t.prompt.important}] ` : '';
    lines.push(`[${formatClock(s.tStartMs)}] ${mark}${name(s.speakerLabel)}: ${src}${tr ? ` => ${tr}` : ''}`);
  }
  if (segments.length === 0) lines.push(t.none);
  lines.push('', `## ${t.prompt.notes}`);
  for (const n of notes) lines.push(`[${formatClock(n.tMs)}] ${n.text.replace(/\s+/g, ' ').trim()}`);
  if (notes.length === 0) lines.push(t.none);
  return lines.join('\n');
}

/** Ngày giờ theo giờ máy: dd/mm/yyyy HH:mm. */
export function formatDateTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return t.duration.lessThanMinute;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return fill(t.duration.minutes, { m });
  return m === 0 ? fill(t.duration.hours, { h }) : fill(t.duration.hoursMinutes, { h, m });
}

/** FR-MEMO-002: phần đầu memo. `durationMs` là thời gian họp không tính lúc tạm dừng. */
export function renderHeader(meeting: Meeting, durationMs: number): string {
  const value = (v: string | null) => (v?.trim() ? v.trim() : t.notProvided);
  const started = meeting.startedAt ?? meeting.createdAt;
  return [
    `# ${meeting.name}`,
    '',
    `- **${t.header.dateTime}:** ${formatDateTime(started)}`,
    `- **${t.header.duration}:** ${formatDuration(durationMs)}`,
    `- **${t.header.customer}:** ${value(meeting.customer)}`,
    `- **${t.header.participants}:** ${value(meeting.participants)}`,
    `- **${t.header.topic}:** ${value(meeting.topic)}`,
  ].join('\n');
}

/** Mốc hợp lệ, viết lại theo dạng chuẩn, bỏ trùng; mốc sai dạng bị bỏ (không bịa mốc). */
function refs(sourceTimes: readonly string[]): string {
  const out: string[] = [];
  for (const raw of sourceTimes) {
    const ms = parseClock(raw.replace(/[[\]]/g, ''));
    const c = ms === null ? null : `[${formatClock(ms)}]`;
    if (c && !out.includes(c)) out.push(c);
  }
  return out.length ? ` ${out.join(' ')}` : '';
}

const orUnknown = (s: string) => (s.trim() ? s.trim() : t.unknown);
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

function section(title: string, items: string[]): string {
  return [`## ${title}`, '', ...(items.length ? items : [t.none])].join('\n');
}

/** Memo hoàn chỉnh (markdown) từ phần đầu + nội dung Claude trả. */
export function renderMemo(header: string, c: MemoContent): string {
  const points = (list: MemoContent['summary']) =>
    list.filter((p) => p.text.trim()).map((p) => `- ${oneLine(p.text)}${refs(p.source_times)}`);
  const actions = c.action_items
    .filter((a) => a.task.trim())
    .map(
      (a) =>
        `- **${t.action.owner}:** ${orUnknown(oneLine(a.owner))}; **${t.action.task}:** ${oneLine(a.task)}; ` +
        `**${t.action.due}:** ${orUnknown(oneLine(a.due))}${refs(a.source_times)}`,
    );
  return [
    header,
    section(t.sections.summary, points(c.summary)),
    section(t.sections.decisions, points(c.decisions)),
    section(t.sections.actions, actions),
    section(t.sections.openIssues, points(c.open_issues)),
  ].join('\n\n');
}

/**
 * FR-MEMO-013: kết quả người dùng dán vào. JSON đúng schema (có thể nằm trong khối ```json) thì dựng memo như
 * khi Claude Code trả; còn lại coi là markdown, dùng nguyên văn. Rỗng → null.
 */
export function parsePasted(text: string): { content: MemoContent } | { markdown: string } | null {
  const body = text.trim();
  if (!body) return null;
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/.exec(body);
  const candidate = (fenced?.[1] ?? body).trim();
  if (candidate.startsWith('{')) {
    try {
      const parsed = memoContentSchema.safeParse(JSON.parse(candidate));
      if (parsed.success) return { content: parsed.data };
    } catch {
      // không phải JSON: dùng như markdown
    }
  }
  return { markdown: body };
}
