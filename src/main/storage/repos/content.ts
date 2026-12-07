import type { Database } from 'better-sqlite3-multiple-ciphers';
import { StorageError } from '../errors';
import type { Memo, MeetingEvent, MeetingEventType, Note } from '../types';

interface NoteRow {
  id: number;
  meeting_id: string;
  t_ms: number;
  text: string;
  created_at: number;
  updated_at: number;
}

function toNote(r: NoteRow): Note {
  return {
    id: r.id,
    meetingId: r.meeting_id,
    tMs: r.t_ms,
    text: r.text,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Ghi chú tay kèm mốc thời gian (FR-DSP-013). */
export class NoteRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  add(meetingId: string, tMs: number, text: string): Note {
    const t = this.now();
    const id = this.db
      .prepare('INSERT INTO notes (meeting_id, t_ms, text, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(meetingId, tMs, text, t, t).lastInsertRowid;
    return this.require(Number(id));
  }

  update(id: number, text: string): Note {
    const r = this.db.prepare('UPDATE notes SET text = ?, updated_at = ? WHERE id = ?').run(text, this.now(), id);
    if (r.changes === 0) throw new StorageError('not-found');
    return this.require(id);
  }

  delete(id: number): void {
    this.db.prepare('DELETE FROM notes WHERE id = ?').run(id);
  }

  list(meetingId: string): Note[] {
    return (
      this.db.prepare('SELECT * FROM notes WHERE meeting_id = ? ORDER BY t_ms, id').all(meetingId) as NoteRow[]
    ).map(toNote);
  }

  private require(id: number): Note {
    const row = this.db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as NoteRow | undefined;
    if (!row) throw new StorageError('not-found');
    return toNote(row);
  }
}

/** Memo của cuộc họp, mỗi cuộc họp một memo (FR-MEMO-001..012). */
export class MemoRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  get(meetingId: string): Memo | null {
    const r = this.db.prepare('SELECT * FROM memos WHERE meeting_id = ?').get(meetingId) as
      | {
          meeting_id: string;
          content_json: string;
          edited_json: string | null;
          created_at: number;
          updated_at: number;
        }
      | undefined;
    return r
      ? {
          meetingId: r.meeting_id,
          contentJson: r.content_json,
          editedJson: r.edited_json,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        }
      : null;
  }

  /** Lưu memo vừa tạo. Tạo lại thì thay cả phần người dùng đã sửa (FR-MEMO-010 đã hỏi xác nhận trước). */
  saveGenerated(meetingId: string, contentJson: string): Memo {
    const t = this.now();
    this.db
      .prepare(
        `INSERT INTO memos (meeting_id, content_json, edited_json, created_at, updated_at) VALUES (?, ?, NULL, ?, ?)
         ON CONFLICT (meeting_id) DO UPDATE SET content_json = excluded.content_json, edited_json = NULL,
           created_at = excluded.created_at, updated_at = excluded.updated_at`,
      )
      .run(meetingId, contentJson, t, t);
    return this.mustGet(meetingId);
  }

  /** Lưu memo người dùng sửa (FR-MEMO-009). */
  saveEdited(meetingId: string, editedJson: string): Memo {
    const r = this.db
      .prepare('UPDATE memos SET edited_json = ?, updated_at = ? WHERE meeting_id = ?')
      .run(editedJson, this.now(), meetingId);
    if (r.changes === 0) throw new StorageError('not-found');
    return this.mustGet(meetingId);
  }

  private mustGet(meetingId: string): Memo {
    const m = this.get(meetingId);
    if (!m) throw new StorageError('not-found');
    return m;
  }
}

/** Sự kiện trong cuộc họp: tạm dừng, đảo chiều, mất kết nối, khoảng trống... */
export class EventRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  add(meetingId: string, type: MeetingEventType, tMs: number, data?: unknown): MeetingEvent {
    const t = this.now();
    const dataJson = data === undefined ? null : JSON.stringify(data);
    const id = this.db
      .prepare('INSERT INTO events (meeting_id, t_ms, type, data_json, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(meetingId, tMs, type, dataJson, t).lastInsertRowid;
    return { id: Number(id), meetingId, tMs, type, dataJson, createdAt: t };
  }

  list(meetingId: string): MeetingEvent[] {
    const rows = this.db.prepare('SELECT * FROM events WHERE meeting_id = ? ORDER BY t_ms, id').all(meetingId) as {
      id: number;
      meeting_id: string;
      t_ms: number;
      type: string;
      data_json: string | null;
      created_at: number;
    }[];
    return rows.map((r) => ({
      id: r.id,
      meetingId: r.meeting_id,
      tMs: r.t_ms,
      type: r.type as MeetingEventType,
      dataJson: r.data_json,
      createdAt: r.created_at,
    }));
  }
}
