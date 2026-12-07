import type { Database } from 'better-sqlite3-multiple-ciphers';

/** Trigram cần ít nhất 3 ký tự; từ ngắn hơn (vd "会議") tìm bằng LIKE, chậm hơn nhưng dữ liệu cá nhân nhỏ. */
const TRIGRAM_MIN = 3;

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Ghép từ ngắn (< 3 ký tự, vd "đi", "de") với từ kế tiếp thành cụm liền nhau, để cụm đủ dài cho trigram
 * và vẫn được bỏ dấu. Cụm cuối còn ngắn thì ghép ngược vào cụm trước. Chỉ khi cả câu tìm quá ngắn mới dùng LIKE.
 */
export function groupShortWords(words: readonly string[]): string[] {
  const out: string[] = [];
  let pending = '';
  for (const w of words) {
    pending = pending ? `${pending} ${w}` : w;
    if ([...w].length >= TRIGRAM_MIN) {
      out.push(pending);
      pending = '';
    }
  }
  if (pending) {
    const last = out.pop();
    out.push(last ? `${last} ${pending}` : pending);
  }
  return out;
}

/**
 * Tìm cuộc họp có từ khóa trong lời gốc, bản dịch, ghi chú hoặc memo (FR-HIS-002, phần từ khóa).
 * Mọi từ phải cùng xuất hiện trong một câu / ghi chú / memo; từ ngắn phải đứng liền từ bên cạnh.
 * Không phân biệt dấu tiếng Việt và hoa thường với từ ≥ 3 ký tự. Lọc theo tên, khách, ngày làm ở C13.
 */
export class SearchRepository {
  constructor(private readonly db: Database) {}

  meetingIdsByKeyword(keyword: string): Set<string> {
    const words = keyword.replace(/đ/g, 'd').replace(/Đ/g, 'D').trim().split(/\s+/u).filter(Boolean);
    if (words.length === 0) return new Set();

    const conds: string[] = [];
    const params: string[] = [];
    for (const chunk of groupShortWords(words)) {
      if ([...chunk].length >= TRIGRAM_MIN) {
        conds.push('body MATCH ?');
        params.push(`"${chunk.replace(/"/g, '""')}"`);
      } else {
        conds.push(`body LIKE ? ESCAPE '\\'`);
        params.push(`%${escapeLike(chunk)}%`);
      }
    }
    const where = conds.join(' AND ');
    const ids = new Set<string>();
    for (const table of ['segments_fts', 'notes_fts', 'memos_fts']) {
      const rows = this.db.prepare(`SELECT DISTINCT meeting_id FROM ${table} WHERE ${where}`).all(...params) as {
        meeting_id: string;
      }[];
      for (const r of rows) ids.add(r.meeting_id);
    }
    return ids;
  }
}
