import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';
import { isStorageError } from '../../src/main/storage/errors';
import { MIGRATIONS, schemaVersion } from '../../src/main/storage/migrations';
import { groupShortWords } from '../../src/main/storage/repos/search';
import type { Meeting, NewSegment } from '../../src/main/storage/types';

let dir: string;
let db: Database;
let repos: Repositories;
let clock: number;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-repo-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  clock = 1_000;
  repos = createRepositories(db, () => ++clock);
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function meeting(over: Partial<Parameters<Repositories['meetings']['create']>[0]> = {}): Meeting {
  return repos.meetings.create({ name: 'Họp', sourceLang: 'ja-JP', targetLang: 'vi-VN', audioMode: 'mic', ...over });
}
function seg(meetingId: string, over: Partial<NewSegment> = {}) {
  return repos.segments.insertFinal({
    meetingId,
    tStartMs: 0,
    tEndMs: 1000,
    sourceChannel: 'mic',
    speakerLabel: '1',
    lang: 'ja-JP',
    text: 'こんにちは',
    ...over,
  });
}
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return isStorageError(e) ? e.code : String(e);
  }
  return undefined;
}

describe('AT-C04: migration', () => {
  it('tạo schema mới nhất, mở lại không chạy lại migration', () => {
    expect(schemaVersion(db)).toBe(MIGRATIONS.length);
    const tables = (db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as { name: string }[]).map(
      (r) => r.name,
    );
    for (const t of [
      'meetings',
      'segments',
      'speakers',
      'notes',
      'memos',
      'glossaries',
      'terms',
      'meeting_glossaries',
      'events',
      'settings',
      'segments_fts',
    ]) {
      expect(tables).toContain(t);
    }
    expect(db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(db.pragma('foreign_keys', { simple: true })).toBe(1);
  });

  it('CSDL do bản mới hơn tạo → schema-too-new', () => {
    const key = randomBytes(32);
    const f = join(dir, 'new.db');
    const d = openEncryptedDatabase(f, key);
    d.pragma(`user_version = ${MIGRATIONS.length + 1}`);
    d.close();
    expect(codeOf(() => openEncryptedDatabase(f, key))).toBe('schema-too-new');
  });
});

describe('AT-C04: MeetingRepository', () => {
  it('FR-MEET-001..005: tạo và đọc lại cuộc họp', () => {
    const m = meeting({ customer: 'ACME', participants: 'An, Tanaka', topic: 'Báo giá', micDeviceId: 'mic-1' });
    expect(repos.meetings.get(m.id)).toEqual(m);
    expect(m).toMatchObject({ status: 'active', customer: 'ACME', audioMode: 'mic', endedAt: null });
    expect(m.startedAt).not.toBeNull();
  });

  it('FR-MEET-004: CSDL từ chối nguồn trùng đích', () => {
    expect(codeOf(() => meeting({ targetLang: 'ja-JP' }))).toMatch(/CHECK/);
  });

  it('FR-HIS-001 / FR-MEET-006: danh sách mới nhất trước; latest() là cuộc gần nhất', () => {
    const a = meeting({ name: 'A', startedAt: 10 });
    const b = meeting({ name: 'B', startedAt: 30 });
    meeting({ name: 'C', startedAt: 20 });
    expect(repos.meetings.list().map((m) => m.name)).toEqual(['B', 'C', 'A']);
    expect(repos.meetings.latest()?.id).toBe(b.id);
    expect(a.id).not.toBe(b.id);
  });

  it('FR-HIS-008: sửa thông tin cuộc họp', () => {
    const m = meeting();
    const u = repos.meetings.updateInfo(m.id, { name: 'Tên mới', customer: null, topic: 'Chủ đề' });
    expect(u).toMatchObject({ name: 'Tên mới', customer: null, topic: 'Chủ đề' });
    expect(u.updatedAt).toBeGreaterThan(m.updatedAt);
  });

  it('FR-MEET-014: kết thúc ghi thời điểm kết thúc; listUnfinished chỉ còn cuộc chưa xong', () => {
    const a = meeting();
    const b = meeting();
    const ended = repos.meetings.setStatus(a.id, 'ended');
    expect(ended.endedAt).not.toBeNull();
    repos.meetings.setStatus(b.id, 'interrupted');
    expect(repos.meetings.listUnfinished().map((m) => m.id)).toEqual([b.id]);
    expect(codeOf(() => repos.meetings.setStatus('không-có', 'ended'))).toBe('not-found');
  });

  it('FR-HIS-010: xóa cuộc họp xóa luôn câu, ghi chú, memo, người nói, sự kiện, chỉ mục tìm kiếm', () => {
    const m = meeting();
    seg(m.id, { text: 'xin chào khách hàng' });
    repos.notes.add(m.id, 500, 'ghi chú');
    repos.memos.saveGenerated(m.id, JSON.stringify({ summary: ['tóm tắt'] }));
    repos.events.add(m.id, 'pause', 100);
    repos.meetings.setStatus(m.id, 'ended');
    expect(repos.meetings.delete([m.id])).toBe(1);
    for (const t of ['segments', 'notes', 'memos', 'speakers', 'events', 'segments_fts', 'notes_fts', 'memos_fts']) {
      expect((db.prepare(`SELECT count(*) AS c FROM ${t}`).get() as { c: number }).c, t).toBe(0);
    }
  });

  it('FR-HIS-012: không xóa cuộc họp đang họp / tạm dừng, và không xóa cuộc nào trong lô', () => {
    const ended = meeting();
    repos.meetings.setStatus(ended.id, 'ended');
    const live = meeting();
    repos.meetings.setStatus(live.id, 'paused');
    expect(codeOf(() => repos.meetings.delete([ended.id, live.id]))).toBe('meeting-in-progress');
    expect(repos.meetings.list()).toHaveLength(2);
  });
});

describe('AT-C04: SegmentRepository / SpeakerRepository', () => {
  it('FR-TRN-010: câu chốt lưu đủ lời gốc, ngôn ngữ, bản dịch, mốc thời gian, người nói, nguồn âm', () => {
    const m = meeting({ audioMode: 'both' });
    const s = seg(m.id, {
      tStartMs: 1200,
      tEndMs: 3400,
      sourceChannel: 'system',
      speakerLabel: '2',
      translation: 'Xin chào',
      confidence: 0.91,
    });
    expect(s).toMatchObject({
      tStartMs: 1200,
      tEndMs: 3400,
      sourceChannel: 'system',
      speakerLabel: '2',
      lang: 'ja-JP',
      text: 'こんにちは',
      translation: 'Xin chào',
      translationMt: 'Xin chào',
      translationState: 'done',
      verifyStatus: 'unchecked',
      confidence: 0.91,
      important: false,
    });
    expect(repos.speakers.list(m.id)).toEqual([{ meetingId: m.id, label: '2', displayName: null }]);
  });

  it('FR-SPK-005: người nói không xác định lưu null, không tạo nhãn', () => {
    const m = meeting();
    expect(seg(m.id, { speakerLabel: null }).speakerLabel).toBeNull();
    expect(repos.speakers.list(m.id)).toEqual([]);
  });

  it('FR-TRN-015: câu dịch bù được xếp đúng vị trí theo thời gian', () => {
    const m = meeting();
    seg(m.id, { tStartMs: 0, text: 'a' });
    seg(m.id, { tStartMs: 9000, text: 'c' });
    seg(m.id, { tStartMs: 4000, text: 'b' });
    expect(repos.segments.listByMeeting(m.id).map((s) => s.text)).toEqual(['a', 'b', 'c']);
  });

  it('FR-TRN-011 / 009: chưa dịch, dịch thất bại, không dịch', () => {
    const m = meeting();
    const s = seg(m.id);
    expect(s.translationState).toBe('pending');
    expect(repos.segments.setMachineTranslation(s.id, 'failed').translationState).toBe('failed');
    expect(repos.segments.listUntranslated(m.id).map((x) => x.id)).toEqual([s.id]);
    const done = repos.segments.setMachineTranslation(s.id, 'done', 'Xin chào');
    expect(done).toMatchObject({ translation: 'Xin chào', translationMt: 'Xin chào' });
    expect(repos.segments.listUntranslated(m.id)).toEqual([]);
    const other = seg(m.id, { lang: 'en-US', text: 'hello', translationState: 'skipped' });
    expect(other.translationState).toBe('skipped');
  });

  it('FR-TRN-018/020: Claude sửa bản dịch → thay bản hiện tại, giữ bản máy ban đầu', () => {
    const m = meeting();
    const s = seg(m.id, { translation: 'Chào' });
    expect(repos.segments.listUnverified(m.id).map((x) => x.id)).toEqual([s.id]);
    const r = repos.segments.applyVerification(s.id, 'fixed', 'Xin chào anh');
    expect(r.replaced).toBe(true);
    expect(r.segment).toMatchObject({ translation: 'Xin chào anh', translationMt: 'Chào', verifyStatus: 'fixed' });
    expect(repos.segments.listUnverified(m.id)).toEqual([]);
    expect(repos.segments.applyVerification(seg(m.id, { translation: 'x' }).id, 'checked').segment.verifyStatus).toBe(
      'checked',
    );
  });

  it('FR-TRN-022: Claude không ghi đè bản dịch người dùng đã sửa tay', () => {
    const m = meeting();
    const s = seg(m.id, { translation: 'Chào' });
    repos.segments.editTranslation(s.id, 'Bản của tôi');
    const r = repos.segments.applyVerification(s.id, 'fixed', 'Bản của Claude');
    expect(r.replaced).toBe(false);
    expect(r.segment).toMatchObject({ translationEdited: 'Bản của tôi', translation: 'Chào' });
  });

  it('FR-HIS-005..007: sửa lời gốc / bản dịch được lưu riêng, bỏ sửa được', () => {
    const m = meeting();
    const s = seg(m.id, { translation: 'Chào' });
    expect(repos.segments.editText(s.id, 'こんにちは！')).toMatchObject({
      text: 'こんにちは',
      textEdited: 'こんにちは！',
    });
    expect(repos.segments.editTranslation(s.id, 'Xin chào!').translationEdited).toBe('Xin chào!');
    expect(repos.segments.editText(s.id, null).textEdited).toBeNull();
  });

  it('FR-DSP-010: đánh dấu và bỏ đánh dấu câu quan trọng', () => {
    const s = seg(meeting().id);
    expect(repos.segments.setImportant(s.id, true).important).toBe(true);
    expect(repos.segments.setImportant(s.id, false).important).toBe(false);
  });

  it('FR-SPK-002/003: đổi tên nhãn áp dụng theo nhãn; đổi nhãn một câu chỉ đổi câu đó', () => {
    const m = meeting();
    const a = seg(m.id, { speakerLabel: '1' });
    const b = seg(m.id, { speakerLabel: '1' });
    repos.speakers.rename(m.id, '1', 'Tanaka');
    expect(repos.speakers.list(m.id)).toEqual([{ meetingId: m.id, label: '1', displayName: 'Tanaka' }]);
    repos.segments.setSpeaker(b.id, '3');
    expect(repos.segments.get(a.id)?.speakerLabel).toBe('1');
    expect(repos.segments.get(b.id)?.speakerLabel).toBe('3');
    expect(repos.speakers.list(m.id).map((s) => s.label)).toEqual(['1', '3']);
    expect(codeOf(() => repos.segments.setImportant(999, true))).toBe('not-found');
  });
});

describe('AT-C04: Note / Memo / Event / Settings', () => {
  it('FR-DSP-013: ghi chú tay kèm mốc thời gian: thêm, sửa, xóa, liệt kê theo thời gian', () => {
    const m = meeting();
    const n2 = repos.notes.add(m.id, 9000, 'sau');
    const n1 = repos.notes.add(m.id, 1000, 'trước');
    expect(repos.notes.list(m.id).map((n) => n.text)).toEqual(['trước', 'sau']);
    expect(repos.notes.update(n1.id, 'trước (sửa)').text).toBe('trước (sửa)');
    repos.notes.delete(n2.id);
    expect(repos.notes.list(m.id)).toHaveLength(1);
  });

  it('FR-MEMO-009/010: lưu memo, sửa memo, tạo lại thay cả phần đã sửa', () => {
    const m = meeting();
    expect(repos.memos.get(m.id)).toBeNull();
    repos.memos.saveGenerated(m.id, '{"v":1}');
    expect(repos.memos.saveEdited(m.id, '{"v":"sửa"}')).toMatchObject({
      contentJson: '{"v":1}',
      editedJson: '{"v":"sửa"}',
    });
    expect(repos.memos.saveGenerated(m.id, '{"v":2}')).toMatchObject({ contentJson: '{"v":2}', editedJson: null });
    expect(codeOf(() => repos.memos.saveEdited(meeting().id, '{}'))).toBe('not-found');
  });

  it('sự kiện trong cuộc họp được ghi theo thời gian', () => {
    const m = meeting();
    repos.events.add(m.id, 'swap-direction', 5000, { from: 'ja-JP', to: 'vi-VN' });
    repos.events.add(m.id, 'pause', 1000);
    expect(repos.events.list(m.id).map((e) => [e.type, e.dataJson])).toEqual([
      ['pause', null],
      ['swap-direction', '{"from":"ja-JP","to":"vi-VN"}'],
    ]);
  });

  it('cài đặt đọc qua schema; giá trị sai kiểu coi như chưa đặt', () => {
    const FontSize = z.number().int().min(10).max(48);
    expect(repos.settings.get('fontSize', FontSize)).toBeUndefined();
    repos.settings.set('fontSize', 20);
    expect(repos.settings.get('fontSize', FontSize)).toBe(20);
    repos.settings.set('fontSize', 'lớn');
    expect(repos.settings.get('fontSize', FontSize)).toBeUndefined();
    repos.settings.delete('fontSize');
    expect(repos.settings.get('fontSize', z.unknown())).toBeUndefined();
  });
});

describe('AT-C04: GlossaryRepository', () => {
  it('FR-GLO-001/002: tạo, đổi tên, xóa bộ (xóa luôn thuật ngữ)', () => {
    const g = repos.glossaries.create(' Bộ IT ');
    expect(g.name).toBe('Bộ IT');
    expect(repos.glossaries.rename(g.id, 'Bộ CNTT').name).toBe('Bộ CNTT');
    repos.glossaries.addTerm(g.id, { src: 'API', srcLang: 'en-US', vi: 'API' });
    repos.glossaries.delete(g.id);
    expect(repos.glossaries.list()).toEqual([]);
    expect((db.prepare('SELECT count(*) AS c FROM terms').get() as { c: number }).c).toBe(0);
  });

  it('FR-GLO-003/004: thêm, sửa, xóa thuật ngữ; bỏ cột trùng ngôn ngữ gốc', () => {
    const g = repos.glossaries.create('Bộ');
    const t = repos.glossaries.addTerm(g.id, { src: '見積書', srcLang: 'ja-JP', vi: 'báo giá', ja: '見積書' });
    expect(t).toMatchObject({ src: '見積書', srcLang: 'ja-JP', vi: 'báo giá', en: null, ja: null });
    expect(
      repos.glossaries.updateTerm(t.id, { src: '見積書', srcLang: 'ja-JP', vi: 'bảng báo giá', en: 'quotation' }),
    ).toMatchObject({ vi: 'bảng báo giá', en: 'quotation' });
    repos.glossaries.deleteTerm(t.id);
    expect(repos.glossaries.listTerms(g.id)).toEqual([]);
  });

  it('FR-GLO-003: thiếu thuật ngữ gốc hoặc thiếu cách dịch → invalid-term', () => {
    const g = repos.glossaries.create('Bộ');
    expect(codeOf(() => repos.glossaries.addTerm(g.id, { src: '  ', srcLang: 'en-US', vi: 'x' }))).toBe('invalid-term');
    expect(codeOf(() => repos.glossaries.addTerm(g.id, { src: 'API', srcLang: 'en-US', en: 'API' }))).toBe(
      'invalid-term',
    );
  });

  it('FR-GLO-005: trùng thuật ngữ gốc cùng ngôn ngữ trong bộ → duplicate-term (không phân biệt hoa thường)', () => {
    const g = repos.glossaries.create('Bộ');
    const other = repos.glossaries.create('Bộ khác');
    repos.glossaries.addTerm(g.id, { src: 'Invoice', srcLang: 'en-US', vi: 'hóa đơn' });
    expect(codeOf(() => repos.glossaries.addTerm(g.id, { src: 'invoice', srcLang: 'en-US', vi: 'hđ' }))).toBe(
      'duplicate-term',
    );
    expect(repos.glossaries.addTerm(other.id, { src: 'Invoice', srcLang: 'en-US', vi: 'hóa đơn' }).glossaryId).toBe(
      other.id,
    );
    const t2 = repos.glossaries.addTerm(g.id, { src: 'Receipt', srcLang: 'en-US', vi: 'biên lai' });
    expect(codeOf(() => repos.glossaries.updateTerm(t2.id, { src: 'INVOICE', srcLang: 'en-US', vi: 'x' }))).toBe(
      'duplicate-term',
    );
  });

  it('FR-GLO-006/007: bộ từ điển của cuộc họp giữ thứ tự chọn', () => {
    const m = meeting();
    const a = repos.glossaries.create('A');
    const b = repos.glossaries.create('B');
    repos.glossaries.setMeetingGlossaries(m.id, [b.id, a.id, b.id]);
    expect(repos.glossaries.listMeetingGlossaryIds(m.id)).toEqual([b.id, a.id]);
    repos.glossaries.setMeetingGlossaries(m.id, []);
    expect(repos.glossaries.listMeetingGlossaryIds(m.id)).toEqual([]);
  });
});

describe('AT-C04: tìm kiếm (FTS5, phần từ khóa của FR-HIS-002)', () => {
  it('tìm trong lời gốc, bản dịch, ghi chú, memo; không dấu khớp có dấu', () => {
    const a = meeting({ name: 'A' });
    const b = meeting({ name: 'B' });
    const c = meeting({ name: 'C' });
    seg(a.id, { text: '会議の議題', translation: 'Chương trình cuộc họp' });
    repos.notes.add(b.id, 0, 'Gửi báo giá cho khách');
    repos.memos.saveGenerated(c.id, JSON.stringify({ decisions: [{ text: 'Chốt đề xuất' }] }));
    const find = (q: string) => [...repos.search.meetingIdsByKeyword(q)].sort();
    expect(find('cuoc hop')).toEqual([a.id]);
    expect(find('議題')).toEqual([a.id]);
    expect(find('BÁO GIÁ')).toEqual([b.id]);
    expect(find('de xuat')).toEqual([c.id]);
    expect(find('ĐỀ XUẤT')).toEqual([c.id]);
    expect(find('decisions')).toEqual([]);
    expect(find('không có từ này')).toEqual([]);
    expect(find('   ')).toEqual([]);
  });

  it('chỉ mục cập nhật khi sửa câu, sửa memo, xóa ghi chú', () => {
    const m = meeting();
    const s = seg(m.id, { text: 'hello' });
    repos.segments.editText(s.id, 'quotation');
    expect(repos.search.meetingIdsByKeyword('quotation').has(m.id)).toBe(true);
    expect(repos.search.meetingIdsByKeyword('hello').has(m.id)).toBe(false);
    repos.memos.saveGenerated(m.id, '{"a":"xxx"}');
    repos.memos.saveEdited(m.id, '{"a":"invoice"}');
    expect(repos.search.meetingIdsByKeyword('invoice').has(m.id)).toBe(true);
    const n = repos.notes.add(m.id, 0, 'shipment');
    repos.notes.delete(n.id);
    expect(repos.search.meetingIdsByKeyword('shipment').size).toBe(0);
  });

  it('ký tự đặc biệt trong từ khóa không làm lỗi truy vấn', () => {
    const m = meeting();
    seg(m.id, { text: '50% "giảm" giá_a' });
    expect(repos.search.meetingIdsByKeyword('50%').has(m.id)).toBe(true);
    expect(repos.search.meetingIdsByKeyword('"giảm"').has(m.id)).toBe(true);
    expect(repos.search.meetingIdsByKeyword('a_').size).toBe(0);
  });
});

describe('groupShortWords', () => {
  it('ghép từ ngắn với từ kế tiếp; từ ngắn ở cuối ghép vào cụm trước', () => {
    expect(groupShortWords(['de', 'xuat'])).toEqual(['de xuat']);
    expect(groupShortWords(['bao', 'gia'])).toEqual(['bao', 'gia']);
    expect(groupShortWords(['đi', 'ăn'])).toEqual(['đi ăn']);
    expect(groupShortWords(['hợp', 'đồng', 'số', '5'])).toEqual(['hợp', 'đồng số 5']);
    expect(groupShortWords(['会議'])).toEqual(['会議']);
  });
});
