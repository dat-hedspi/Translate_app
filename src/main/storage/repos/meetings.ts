import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3-multiple-ciphers';
import type { CaptureMode } from '@shared/audio/types';
import type { SttLanguage } from '../../providers/stt/types';
import { StorageError } from '../errors';
import type { Meeting, MeetingInfoPatch, MeetingStatus, NewMeeting } from '../types';

interface MeetingRow {
  id: string;
  name: string;
  customer: string | null;
  participants: string | null;
  topic: string | null;
  source_lang: string;
  target_lang: string;
  audio_mode: string;
  mic_device_id: string | null;
  status: string;
  created_at: number;
  started_at: number | null;
  ended_at: number | null;
  updated_at: number;
}

/** Giá trị đã được CHECK trong schema bảo đảm, nên ép kiểu tại đây là an toàn. */
function toMeeting(r: MeetingRow): Meeting {
  return {
    id: r.id,
    name: r.name,
    customer: r.customer,
    participants: r.participants,
    topic: r.topic,
    sourceLang: r.source_lang as SttLanguage,
    targetLang: r.target_lang as SttLanguage,
    audioMode: r.audio_mode as CaptureMode,
    micDeviceId: r.mic_device_id,
    status: r.status as MeetingStatus,
    createdAt: r.created_at,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    updatedAt: r.updated_at,
  };
}

const ORDER = 'ORDER BY coalesce(started_at, created_at) DESC, created_at DESC';
const IN_PROGRESS: readonly MeetingStatus[] = ['active', 'paused'];

export class MeetingRepository {
  constructor(
    private readonly db: Database,
    private readonly now: () => number,
  ) {}

  create(input: NewMeeting): Meeting {
    const t = this.now();
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO meetings (id, name, customer, participants, topic, source_lang, target_lang, audio_mode,
           mic_device_id, status, created_at, started_at, updated_at)
         VALUES (@id, @name, @customer, @participants, @topic, @sourceLang, @targetLang, @audioMode,
           @micDeviceId, @status, @t, @startedAt, @t)`,
      )
      .run({
        id,
        name: input.name,
        customer: input.customer ?? null,
        participants: input.participants ?? null,
        topic: input.topic ?? null,
        sourceLang: input.sourceLang,
        targetLang: input.targetLang,
        audioMode: input.audioMode,
        micDeviceId: input.micDeviceId ?? null,
        status: input.status ?? 'active',
        startedAt: input.startedAt === undefined ? t : input.startedAt,
        t,
      });
    return this.require(id);
  }

  get(id: string): Meeting | null {
    const row = this.db.prepare('SELECT * FROM meetings WHERE id = ?').get(id) as MeetingRow | undefined;
    return row ? toMeeting(row) : null;
  }

  require(id: string): Meeting {
    const m = this.get(id);
    if (!m) throw new StorageError('not-found');
    return m;
  }

  /** Mới nhất trước (FR-HIS-001). */
  list(): Meeting[] {
    return (this.db.prepare(`SELECT * FROM meetings ${ORDER}`).all() as MeetingRow[]).map(toMeeting);
  }

  /** Cuộc họp gần nhất, để điền sẵn cài đặt khi tạo họp mới (FR-MEET-006). */
  latest(): Meeting | null {
    const row = this.db.prepare(`SELECT * FROM meetings ${ORDER} LIMIT 1`).get() as MeetingRow | undefined;
    return row ? toMeeting(row) : null;
  }

  /**
   * FR-MEET-016 (C15): lúc mở app không có phiên nào đang chạy, nên cuộc họp còn "Đang họp" là do app bị đóng đột ngột:
   * chuyển sang Gián đoạn. Cuộc họp Tạm dừng giữ nguyên. Trả số cuộc họp đã chuyển.
   */
  markInterruptedOnStartup(): number {
    return this.db
      .prepare(`UPDATE meetings SET status = 'interrupted', updated_at = ? WHERE status = 'active'`)
      .run(this.now()).changes;
  }

  /** Cuộc họp chưa kết thúc: dùng cho FR-MEET-016/017 và FR-HIS-011. */
  listUnfinished(): Meeting[] {
    return (this.db.prepare(`SELECT * FROM meetings WHERE status <> 'ended' ${ORDER}`).all() as MeetingRow[]).map(
      toMeeting,
    );
  }

  updateInfo(id: string, patch: MeetingInfoPatch): Meeting {
    const cur = this.require(id);
    const next = { ...cur, ...patch };
    this.db
      .prepare(
        `UPDATE meetings SET name = @name, customer = @customer, participants = @participants, topic = @topic,
           mic_device_id = @micDeviceId, updated_at = @t WHERE id = @id`,
      )
      .run({
        id,
        name: next.name,
        customer: next.customer,
        participants: next.participants,
        topic: next.topic,
        micDeviceId: next.micDeviceId,
        t: this.now(),
      });
    return this.require(id);
  }

  /** FR-MEET-012: đảo chiều dịch cho các câu sau. CSDL chặn nguồn trùng đích (CHECK). */
  setDirection(id: string, sourceLang: SttLanguage, targetLang: SttLanguage): Meeting {
    const r = this.db
      .prepare('UPDATE meetings SET source_lang = ?, target_lang = ?, updated_at = ? WHERE id = ?')
      .run(sourceLang, targetLang, this.now(), id);
    if (r.changes === 0) throw new StorageError('not-found');
    return this.require(id);
  }

  /** FR-MEET-013: đổi nguồn âm / thiết bị micro giữa chừng. */
  setAudio(id: string, audioMode: CaptureMode, micDeviceId: string | null): Meeting {
    const r = this.db
      .prepare('UPDATE meetings SET audio_mode = ?, mic_device_id = ?, updated_at = ? WHERE id = ?')
      .run(audioMode, micDeviceId, this.now(), id);
    if (r.changes === 0) throw new StorageError('not-found');
    return this.require(id);
  }

  /** Đổi trạng thái; chuyển sang `ended` thì ghi thời điểm kết thúc. Kiểm tra chuyển trạng thái hợp lệ ở C07. */
  setStatus(id: string, status: MeetingStatus): Meeting {
    const t = this.now();
    const r = this.db
      .prepare(
        `UPDATE meetings SET status = @status, updated_at = @t,
           ended_at = CASE WHEN @status = 'ended' THEN coalesce(ended_at, @t) ELSE ended_at END
         WHERE id = @id`,
      )
      .run({ id, status, t });
    if (r.changes === 0) throw new StorageError('not-found');
    return this.require(id);
  }

  /**
   * Xóa vĩnh viễn cuộc họp cùng bản ghi, ghi chú, memo (FR-HIS-010). Không xóa cuộc họp đang họp
   * hoặc tạm dừng (FR-HIS-012): khi đó không xóa cuộc nào và báo lỗi.
   */
  delete(ids: readonly string[]): number {
    if (ids.length === 0) return 0;
    return this.db.transaction(() => {
      const busy = ids.some((id) => {
        const m = this.get(id);
        return m !== null && IN_PROGRESS.includes(m.status);
      });
      if (busy) throw new StorageError('meeting-in-progress');
      const stmt = this.db.prepare('DELETE FROM meetings WHERE id = ?');
      return ids.reduce((n, id) => n + stmt.run(id).changes, 0);
    })();
  }
}
