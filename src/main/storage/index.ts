import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openEncryptedDatabase, type Database } from './database';
import { loadOrCreateDbKey } from './db-key';
import { EventRepository, MemoRepository, NoteRepository } from './repos/content';
import { GlossaryRepository } from './repos/glossaries';
import { MeetingRepository } from './repos/meetings';
import { SearchRepository } from './repos/search';
import { SegmentRepository, SpeakerRepository } from './repos/segments';
import { SettingsRepository } from './repos/settings';
import type { SecretBox } from './secret-box';

export interface Repositories {
  meetings: MeetingRepository;
  segments: SegmentRepository;
  speakers: SpeakerRepository;
  notes: NoteRepository;
  memos: MemoRepository;
  events: EventRepository;
  glossaries: GlossaryRepository;
  settings: SettingsRepository;
  search: SearchRepository;
}

export function createRepositories(db: Database, now: () => number = Date.now): Repositories {
  return {
    meetings: new MeetingRepository(db, now),
    segments: new SegmentRepository(db, now),
    speakers: new SpeakerRepository(db),
    notes: new NoteRepository(db, now),
    memos: new MemoRepository(db, now),
    events: new EventRepository(db, now),
    glossaries: new GlossaryRepository(db, now),
    settings: new SettingsRepository(db, now),
    search: new SearchRepository(db),
  };
}

export interface AppStorage {
  db: Database;
  repos: Repositories;
  /** `weak`: khóa chỉ được che, không gắn với tài khoản hệ điều hành (Linux thiếu kho khóa). C05 cảnh báo. */
  protection: 'os' | 'weak';
  close(): void;
}

export const STORAGE_FILES = { dir: 'data', db: 'app.db', key: 'db.key' } as const;

/** Mở (hoặc tạo lần đầu) CSDL mã hóa trong `<userData>/data/` (ADR-005). */
export async function openAppStorage(userDataDir: string, box: SecretBox): Promise<AppStorage> {
  const dir = join(userDataDir, STORAGE_FILES.dir);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const dbFile = join(dir, STORAGE_FILES.db);
  const key = await loadOrCreateDbKey(box, join(dir, STORAGE_FILES.key), dbFile);
  const db = openEncryptedDatabase(dbFile, key);
  key.fill(0);
  return {
    db,
    repos: createRepositories(db),
    protection: box.protection(),
    close: () => db.close(),
  };
}

export { StorageError, isStorageError, type StorageErrorCode } from './errors';
export type * from './types';
