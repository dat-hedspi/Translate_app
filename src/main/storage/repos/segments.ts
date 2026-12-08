import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { AudioSourceKind } from '@shared/audio/types';
import { StorageError } from '../errors';
import type { NewSegment, Segment, Speaker, TranslationState, VerifyStatus } from '../types';

interface SegmentRow {
  id: number;
  meeting_id: string;
  t_start_ms: number;
  t_end_ms: number;
  source_channel: string;
  speaker_label: string | null;
  lang: string | null;
  text: string;
  text_edited: string | null;
  confidence: number | null;
  low_confidence: number;
  translation_state: string;
  translation_mt: string | null;
  translation: string | null;
  translation_edited: string | null;
  verify_status: string;
  important: number;
  created_at: number;
  updated_at: number;
}

function toSegment(r: SegmentRow): Segment {
  return {
    id: r.id,
    meetingId: r.meeting_id,
    tStartMs: r.t_start_ms,
    tEndMs: r.t_end_ms,
    sourceChannel: r.source_channel as AudioSourceKind,
    speakerLabel: r.speaker_label,
    lang: r.lang,
    text: r.text,
    textEdited: r.text_edited,
    confidence: r.confidence,
    lowConfidence: r.low_confidence === 1,
    translationState: r.translation_state as TranslationState,
    translationMt: r.translation_mt,
    translation: r.translation,
    translationEdited: r.translation_edited,
    verifyStatus: r.verify_status as VerifyStatus,
    important: r.important === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/**
 * Bản ghi câu của cuộc họp (FR-TRN-010). Chỉ lưu câu đã chốt; câu tạm chỉ hiển thị.
 * Mỗi thao tác ghi là một câu lệnh / transaction riêng, xong là đã nằm trên đĩa (NFR-REL-001).
 */
export class SegmentRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  /** Ghi một câu chốt, đồng thời ghi nhận nhãn người nói mới (nếu có) trong cùng transaction. */
  insertFinal(input: NewSegment): Segment {
    const t = this.now();
    const id = this.db.transaction(() => {
      if (input.speakerLabel !== null) {
        this.db
          .prepare('INSERT OR IGNORE INTO speakers (meeting_id, label) VALUES (?, ?)')
          .run(input.meetingId, input.speakerLabel);
      }
      const translation = input.translation ?? null;
      return this.db
        .prepare(
          `INSERT INTO segments (meeting_id, t_start_ms, t_end_ms, source_channel, speaker_label, lang, text,
             confidence, low_confidence, translation_state, translation_mt, translation, created_at, updated_at)
           VALUES (@meetingId, @tStartMs, @tEndMs, @sourceChannel, @speakerLabel, @lang, @text,
             @confidence, @low, @state, @translation, @translation, @t, @t)`,
        )
        .run({
          meetingId: input.meetingId,
          tStartMs: input.tStartMs,
          tEndMs: input.tEndMs,
          sourceChannel: input.sourceChannel,
          speakerLabel: input.speakerLabel,
          lang: input.lang,
          text: input.text,
          confidence: input.confidence ?? null,
          low: input.lowConfidence ? 1 : 0,
          state: input.translationState ?? (translation === null ? 'pending' : 'done'),
          translation,
          t,
        }).lastInsertRowid;
    })();
    return this.require(Number(id));
  }

  get(id: number): Segment | null {
    const row = this.db.prepare('SELECT * FROM segments WHERE id = ?').get(id) as SegmentRow | undefined;
    return row ? toSegment(row) : null;
  }

  require(id: number): Segment {
    const s = this.get(id);
    if (!s) throw new StorageError('not-found');
    return s;
  }

  /** Theo thời gian; câu dịch bù được chèn đúng vị trí nhờ sắp theo t_start_ms (FR-TRN-015). */
  listByMeeting(meetingId: string): Segment[] {
    return (
      this.db
        .prepare('SELECT * FROM segments WHERE meeting_id = ? ORDER BY t_start_ms, id')
        .all(meetingId) as SegmentRow[]
    ).map(toSegment);
  }

  /** Câu bắt đầu trong khoảng [fromMs, toMs] (lọc câu trùng giữa hai nguồn, C09). */
  listNear(meetingId: string, fromMs: number, toMs: number): Segment[] {
    return (
      this.db
        .prepare('SELECT * FROM segments WHERE meeting_id = ? AND t_start_ms BETWEEN ? AND ? ORDER BY t_start_ms, id')
        .all(meetingId, fromMs, toMs) as SegmentRow[]
    ).map(toSegment);
  }

  /** Xóa câu (câu trùng do micro thu lại tiếng loa, C09). */
  delete(id: number): void {
    this.db.prepare('DELETE FROM segments WHERE id = ?').run(id);
  }

  /**
   * Câu cần kiểm tra theo ngữ cảnh (FR-TRN-019, 022): có bản dịch máy, chưa kiểm tra.
   * Gồm cả câu "Chưa dịch" (`failed`): Claude Code dịch lại (FR-TRN-011, C09).
   */
  listUnverified(meetingId: string): Segment[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM segments WHERE meeting_id = ? AND verify_status = 'unchecked'
             AND translation_state IN ('done', 'failed')
           ORDER BY t_start_ms, id`,
        )
        .all(meetingId) as SegmentRow[]
    ).map(toSegment);
  }

  /** Câu chưa dịch được, để dịch lại (FR-TRN-011). */
  listUntranslated(meetingId: string): Segment[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM segments WHERE meeting_id = ? AND translation_state IN ('pending','failed') ORDER BY t_start_ms, id`,
        )
        .all(meetingId) as SegmentRow[]
    ).map(toSegment);
  }

  /** Kết quả dịch máy. Bản dịch máy đầu tiên được giữ ở `translationMt`. */
  setMachineTranslation(id: number, state: TranslationState, translation: string | null = null): Segment {
    this.run(
      `UPDATE segments SET translation_state = @state,
         translation = CASE WHEN @state = 'done' THEN @translation ELSE translation END,
         translation_mt = CASE WHEN @state = 'done' THEN coalesce(translation_mt, @translation) ELSE translation_mt END,
         updated_at = @t WHERE id = @id`,
      { id, state, translation },
    );
    return this.require(id);
  }

  /**
   * Kết quả kiểm tra theo ngữ cảnh (FR-TRN-018..022). `fixed` thay bản dịch hiện tại, trừ khi người dùng
   * đã sửa tay: khi đó giữ nguyên bản người dùng và trả về `replaced = false`.
   */
  applyVerification(
    id: number,
    status: Exclude<VerifyStatus, 'unchecked'>,
    fixedTranslation?: string,
  ): { segment: Segment; replaced: boolean } {
    return this.db.transaction(() => {
      const cur = this.require(id);
      const replaced = status === 'fixed' && fixedTranslation !== undefined && cur.translationEdited === null;
      this.run(
        `UPDATE segments SET verify_status = @status,
           translation = CASE WHEN @replaced = 1 THEN @translation ELSE translation END, updated_at = @t
         WHERE id = @id`,
        { id, status, replaced: replaced ? 1 : 0, translation: fixedTranslation ?? null },
      );
      return { segment: this.require(id), replaced };
    })();
  }

  /** FR-HIS-005: người dùng chọn dịch lại sau khi sửa lời gốc; bản dịch mới thay cả bản sửa tay. */
  setRetranslated(id: number, translation: string): Segment {
    this.run(
      `UPDATE segments SET translation = @translation, translation_state = 'done',
         translation_mt = coalesce(translation_mt, @translation), translation_edited = NULL,
         verify_status = 'checked', updated_at = @t WHERE id = @id`,
      { id, translation },
    );
    return this.require(id);
  }

  /** Người dùng sửa lời gốc (FR-HIS-005, 007). Truyền null để bỏ bản sửa. */
  editText(id: number, text: string | null): Segment {
    this.run('UPDATE segments SET text_edited = @text, updated_at = @t WHERE id = @id', { id, text });
    return this.require(id);
  }

  /** Người dùng sửa bản dịch (FR-HIS-006, 007). */
  editTranslation(id: number, text: string | null): Segment {
    this.run('UPDATE segments SET translation_edited = @text, updated_at = @t WHERE id = @id', { id, text });
    return this.require(id);
  }

  /** Đánh dấu câu quan trọng (FR-DSP-010). */
  setImportant(id: number, important: boolean): Segment {
    this.run('UPDATE segments SET important = @v, updated_at = @t WHERE id = @id', { id, v: important ? 1 : 0 });
    return this.require(id);
  }

  /** Đổi nhãn người nói của riêng một câu (FR-SPK-003). null = "Không xác định". */
  setSpeaker(id: number, label: string | null): Segment {
    this.db.transaction(() => {
      const cur = this.require(id);
      if (label !== null) {
        this.db.prepare('INSERT OR IGNORE INTO speakers (meeting_id, label) VALUES (?, ?)').run(cur.meetingId, label);
      }
      this.run('UPDATE segments SET speaker_label = @label, updated_at = @t WHERE id = @id', { id, label });
    })();
    return this.require(id);
  }

  private run(sql: string, params: Record<string, unknown>): void {
    const r = this.db.prepare(sql).run({ ...params, t: this.now() });
    if (r.changes === 0) throw new StorageError('not-found');
  }
}

/** Nhãn người nói của cuộc họp (FR-SPK-001, 002). */
export class SpeakerRepository {
  constructor(private readonly db: Database) {}

  list(meetingId: string): Speaker[] {
    const rows = this.db
      .prepare('SELECT meeting_id, label, display_name FROM speakers WHERE meeting_id = ? ORDER BY rowid')
      .all(meetingId) as { meeting_id: string; label: string; display_name: string | null }[];
    return rows.map((r) => ({ meetingId: r.meeting_id, label: r.label, displayName: r.display_name }));
  }

  /** Đổi tên một nhãn: áp dụng cho mọi câu mang nhãn đó, cả câu sau này (FR-SPK-002). null = về tên mặc định. */
  rename(meetingId: string, label: string, displayName: string | null): void {
    this.db
      .prepare(
        `INSERT INTO speakers (meeting_id, label, display_name) VALUES (?, ?, ?)
         ON CONFLICT (meeting_id, label) DO UPDATE SET display_name = excluded.display_name`,
      )
      .run(meetingId, label, displayName);
  }
}
