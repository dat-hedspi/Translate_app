import type { Database } from 'better-sqlite3-multiple-ciphers';
import { StorageError } from './errors';

/**
 * Schema theo ADR-005. Mỗi phần tử là một phiên bản; chỉ thêm phần tử mới, không sửa phần tử cũ.
 * Thời gian: số mili giây (epoch) cho created_at/updated_at/started_at/ended_at;
 * mốc trong cuộc họp (t_*_ms) tính từ lúc bắt đầu cuộc họp.
 */
const LANGS = `('vi-VN','en-US','ja-JP')`;

/** "đ" không phải "d" có dấu nên FTS không bỏ được: đổi sẵn trong chỉ mục (và trong từ khóa, xem search.ts). */
const fold = (expr: string): string => `replace(replace(${expr}, 'đ', 'd'), 'Đ', 'D')`;
const SEGMENT_BODY = fold(
  `coalesce(new.text_edited, new.text) || char(10) || coalesce(new.translation_edited, new.translation, '')`,
);
const MEMO_BODY = fold(
  `(SELECT coalesce(group_concat(value, char(10)), '') FROM json_tree(coalesce(new.edited_json, new.content_json)) WHERE type = 'text')`,
);

export const MIGRATIONS: readonly string[] = [
  /* v1 */ `
  CREATE TABLE meetings (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    customer      TEXT,
    participants  TEXT,
    topic         TEXT,
    source_lang   TEXT NOT NULL CHECK (source_lang IN ${LANGS}),
    target_lang   TEXT NOT NULL CHECK (target_lang IN ${LANGS}),
    audio_mode    TEXT NOT NULL CHECK (audio_mode IN ('mic','system','both')),
    mic_device_id TEXT,
    status        TEXT NOT NULL CHECK (status IN ('active','paused','interrupted','ended')),
    created_at    INTEGER NOT NULL,
    started_at    INTEGER,
    ended_at      INTEGER,
    updated_at    INTEGER NOT NULL,
    CHECK (source_lang <> target_lang)
  );
  CREATE INDEX meetings_by_start ON meetings (coalesce(started_at, created_at) DESC);

  CREATE TABLE speakers (
    meeting_id   TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    label        TEXT NOT NULL,
    display_name TEXT,
    PRIMARY KEY (meeting_id, label)
  );

  CREATE TABLE segments (
    id                 INTEGER PRIMARY KEY,
    meeting_id         TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    t_start_ms         INTEGER NOT NULL,
    t_end_ms           INTEGER NOT NULL,
    source_channel     TEXT NOT NULL CHECK (source_channel IN ('mic','system')),
    speaker_label      TEXT,
    lang               TEXT,
    text               TEXT NOT NULL,
    text_edited        TEXT,
    confidence         REAL,
    low_confidence     INTEGER NOT NULL DEFAULT 0,
    translation_state  TEXT NOT NULL CHECK (translation_state IN ('pending','done','failed','skipped')),
    translation_mt     TEXT,
    translation        TEXT,
    translation_edited TEXT,
    verify_status      TEXT NOT NULL DEFAULT 'unchecked' CHECK (verify_status IN ('unchecked','checked','fixed')),
    important          INTEGER NOT NULL DEFAULT 0,
    created_at         INTEGER NOT NULL,
    updated_at         INTEGER NOT NULL
  );
  CREATE INDEX segments_by_meeting ON segments (meeting_id, t_start_ms, id);

  CREATE TABLE notes (
    id         INTEGER PRIMARY KEY,
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    t_ms       INTEGER NOT NULL,
    text       TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX notes_by_meeting ON notes (meeting_id, t_ms);

  CREATE TABLE memos (
    id           INTEGER PRIMARY KEY,
    meeting_id   TEXT NOT NULL UNIQUE REFERENCES meetings(id) ON DELETE CASCADE,
    content_json TEXT NOT NULL,
    edited_json  TEXT,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL
  );

  CREATE TABLE glossaries (
    id         INTEGER PRIMARY KEY,
    name       TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE terms (
    id          INTEGER PRIMARY KEY,
    glossary_id INTEGER NOT NULL REFERENCES glossaries(id) ON DELETE CASCADE,
    src         TEXT NOT NULL COLLATE NOCASE,
    src_lang    TEXT NOT NULL CHECK (src_lang IN ${LANGS}),
    vi          TEXT,
    en          TEXT,
    ja          TEXT,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    UNIQUE (glossary_id, src_lang, src)
  );

  CREATE TABLE meeting_glossaries (
    meeting_id  TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    glossary_id INTEGER NOT NULL REFERENCES glossaries(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    PRIMARY KEY (meeting_id, glossary_id)
  );

  CREATE TABLE events (
    id         INTEGER PRIMARY KEY,
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    t_ms       INTEGER NOT NULL,
    type       TEXT NOT NULL,
    data_json  TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX events_by_meeting ON events (meeting_id, t_ms);

  CREATE TABLE settings (
    key        TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  -- Tìm kiếm (FR-HIS-002). Trigram + bỏ dấu: tìm được chuỗi con, "hop" khớp "họp".
  -- Mỗi bảng FTS dùng rowid = id của bảng nguồn để cập nhật/xóa nhanh.
  CREATE VIRTUAL TABLE segments_fts USING fts5 (body, meeting_id UNINDEXED, tokenize = 'trigram remove_diacritics 1');
  CREATE VIRTUAL TABLE notes_fts    USING fts5 (body, meeting_id UNINDEXED, tokenize = 'trigram remove_diacritics 1');
  CREATE VIRTUAL TABLE memos_fts    USING fts5 (body, meeting_id UNINDEXED, tokenize = 'trigram remove_diacritics 1');

  CREATE TRIGGER segments_ai AFTER INSERT ON segments BEGIN
    INSERT INTO segments_fts (rowid, body, meeting_id) VALUES (new.id, ${SEGMENT_BODY}, new.meeting_id);
  END;
  CREATE TRIGGER segments_au AFTER UPDATE OF text, text_edited, translation, translation_edited ON segments BEGIN
    UPDATE segments_fts SET body = ${SEGMENT_BODY} WHERE rowid = new.id;
  END;
  CREATE TRIGGER segments_ad AFTER DELETE ON segments BEGIN
    DELETE FROM segments_fts WHERE rowid = old.id;
  END;

  CREATE TRIGGER notes_ai AFTER INSERT ON notes BEGIN
    INSERT INTO notes_fts (rowid, body, meeting_id) VALUES (new.id, ${fold('new.text')}, new.meeting_id);
  END;
  CREATE TRIGGER notes_au AFTER UPDATE OF text ON notes BEGIN
    UPDATE notes_fts SET body = ${fold('new.text')} WHERE rowid = new.id;
  END;
  CREATE TRIGGER notes_ad AFTER DELETE ON notes BEGIN
    DELETE FROM notes_fts WHERE rowid = old.id;
  END;

  -- Memo: chỉ lấy các giá trị chữ trong JSON, không lấy tên khóa.
  CREATE TRIGGER memos_ai AFTER INSERT ON memos BEGIN
    INSERT INTO memos_fts (rowid, body, meeting_id) VALUES (new.id, ${MEMO_BODY}, new.meeting_id);
  END;
  CREATE TRIGGER memos_au AFTER UPDATE OF content_json, edited_json ON memos BEGIN
    UPDATE memos_fts SET body = ${MEMO_BODY} WHERE rowid = new.id;
  END;
  CREATE TRIGGER memos_ad AFTER DELETE ON memos BEGIN
    DELETE FROM memos_fts WHERE rowid = old.id;
  END;
  `,
];

export function schemaVersion(db: Database): number {
  return db.pragma('user_version', { simple: true }) as number;
}

/** Chạy các migration còn thiếu, mỗi phiên bản trong một transaction. */
export function migrate(db: Database): void {
  const current = schemaVersion(db);
  if (current > MIGRATIONS.length) throw new StorageError('schema-too-new');
  for (let v = current; v < MIGRATIONS.length; v++) {
    const sql = MIGRATIONS[v];
    if (sql === undefined) break;
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}
