import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MeetingContentService } from '../../src/main/meeting/meeting-content';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

let dir: string;
let db: Database;
let repos: Repositories;
let svc: MeetingContentService;
let meetingId: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-content-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
  svc = new MeetingContentService({ repos, elapsedMs: () => 65_000 });
  meetingId = repos.meetings.create({ name: 'H', sourceLang: 'ja-JP', targetLang: 'vi-VN', audioMode: 'mic' }).id;
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function seg(label: string | null) {
  return repos.segments.insertFinal({
    meetingId,
    tStartMs: 0,
    tEndMs: 1,
    sourceChannel: 'mic',
    speakerLabel: label,
    lang: 'ja-JP',
    text: 'はい。',
  });
}

describe('C08: nội dung cuộc họp', () => {
  it('FR-DSP-008, 009: mặc định cỡ vừa, trái-phải; lưu lại lựa chọn; bỏ qua giá trị sai', () => {
    expect(svc.getPrefs()).toEqual({ fontScale: 'm', layout: 'lr' });
    expect(svc.setPrefs({ fontScale: 'xl', layout: 'tb' })).toEqual({ fontScale: 'xl', layout: 'tb' });
    expect(new MeetingContentService({ repos, elapsedMs: () => 0 }).getPrefs()).toEqual({
      fontScale: 'xl',
      layout: 'tb',
    });
    expect(svc.setPrefs({ fontScale: 'huge', layout: 'tb' })).toEqual({ fontScale: 'xl', layout: 'tb' });
  });

  it('FR-DSP-010: đánh dấu và bỏ đánh dấu câu quan trọng', () => {
    const s = seg('mic:1');
    expect(svc.setImportant(s.id, true)?.important).toBe(true);
    expect(repos.segments.require(s.id).important).toBe(true);
    expect(svc.setImportant(s.id, false)?.important).toBe(false);
    expect(svc.setImportant(9999, true)).toBeNull();
    expect(svc.setImportant('1', true)).toBeNull();
  });

  it('FR-SPK-002: đổi tên một nhãn cho cả cuộc họp; tên rỗng về mặc định', () => {
    seg('mic:1');
    seg('mic:2');
    expect(svc.renameSpeaker(meetingId, 'mic:1', '  Tanaka  ')).toEqual([
      { label: 'mic:1', displayName: 'Tanaka' },
      { label: 'mic:2', displayName: null },
    ]);
    expect(svc.renameSpeaker(meetingId, 'mic:1', '')[0]).toEqual({ label: 'mic:1', displayName: null });
  });

  it('FR-SPK-003: đổi người nói của riêng một câu', () => {
    const a = seg('mic:1');
    const b = seg('mic:1');
    expect(svc.setSpeaker(b.id, 'mic:2')?.speakerLabel).toBe('mic:2');
    expect(repos.segments.require(a.id).speakerLabel).toBe('mic:1');
    expect(svc.setSpeaker(b.id, null)?.speakerLabel).toBeNull();
  });

  it('FR-DSP-013: ghi chú lưu kèm mốc thời gian họp; ghi chú rỗng không lưu', () => {
    expect(svc.addNote(meetingId, '  Hỏi lại giá  ')).toMatchObject({ tMs: 65_000, text: 'Hỏi lại giá' });
    expect(svc.addNote(meetingId, '   ')).toBeNull();
    expect(svc.addNote('khong-co', 'x')).toBeNull();
    expect(svc.listNotes(meetingId).map((n) => n.text)).toEqual(['Hỏi lại giá']);
  });
});
