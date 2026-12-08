import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MeetingLiveEvent } from '@shared/meeting-live';
import { FakeClaudeCodeRunner } from '../../src/main/claude/claude-code-runner';
import { fold, HistoryService } from '../../src/main/meeting/history';
import { VerifyQueue } from '../../src/main/meeting/verify-queue';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';
import type { MeetingStatus } from '../../src/main/storage/types';

let dir: string;
let db: Database;
let repos: Repositories;
let clock: number;
let forgotten: string[];
let svc: HistoryService;

function meeting(name: string, over: { customer?: string; status?: MeetingStatus; day?: number } = {}) {
  clock = new Date(2026, 11, over.day ?? 1, 9, 0).getTime();
  const m = repos.meetings.create({
    name,
    customer: over.customer ?? null,
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: 'mic',
    status: over.status ?? 'ended',
    startedAt: clock,
  });
  return m.id;
}

function segment(meetingId: string, text: string, translation: string) {
  return repos.segments.insertFinal({
    meetingId,
    tStartMs: 1000,
    tEndMs: 2000,
    sourceChannel: 'mic',
    speakerLabel: 'mic:1',
    lang: 'ja-JP',
    text,
    translation,
  });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-history-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  clock = 0;
  repos = createRepositories(db, () => clock);
  forgotten = [];
  svc = new HistoryService({
    repos,
    durationMs: () => 30 * 60_000,
    forget: async (id) => {
      forgotten.push(id);
    },
  });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('AT-C13: lịch sử và sửa bản ghi', () => {
  it('FR-HIS-001: mới nhất trước, đủ thông tin mỗi dòng, có cờ đã có memo', () => {
    const a = meeting('Họp A', { day: 1 });
    const b = meeting('Họp B', { day: 3, customer: 'Công ty Đông Á' });
    repos.memos.saveGenerated(a, '{}');
    const list = svc.list({});
    expect(list.map((m) => m.id)).toEqual([b, a]);
    expect(list[0]).toMatchObject({
      name: 'Họp B',
      customer: 'Công ty Đông Á',
      durationMs: 1_800_000,
      sourceLang: 'ja-JP',
      targetLang: 'vi-VN',
      status: 'ended',
      hasMemo: false,
    });
    expect(list[1]?.hasMemo).toBe(true);
  });

  it('FR-HIS-002, 003: lọc theo tên, khách hàng (không dấu), khoảng ngày, từ khóa trong nội dung', () => {
    const a = meeting('Họp báo giá', { day: 1, customer: 'Công ty Đông Á' });
    const b = meeting('Họp kỹ thuật', { day: 5, customer: 'ABC' });
    segment(a, '見積は来週送ります。', 'Tôi sẽ gửi báo giá tuần sau.');
    segment(b, 'サーバー構成について', 'Về cấu hình máy chủ');
    expect(svc.list({ name: 'bao gia' }).map((m) => m.id)).toEqual([a]);
    expect(svc.list({ customer: 'dong a' }).map((m) => m.id)).toEqual([a]);
    expect(
      svc.list({ fromMs: new Date(2026, 11, 4).getTime(), toMs: new Date(2026, 11, 6).getTime() }).map((m) => m.id),
    ).toEqual([b]);
    expect(svc.list({ keyword: 'cấu hình' }).map((m) => m.id)).toEqual([b]);
    expect(svc.list({ keyword: 'gui bao gia' }).map((m) => m.id)).toEqual([a]);
    expect(svc.list({ keyword: 'không có từ này' })).toEqual([]);
    expect(svc.list({ name: 'x'.repeat(1000) })).toEqual([]); // dữ liệu sai: trả rỗng
    expect(fold('Đặng Thị Ánh')).toBe('dang thi anh');
  });

  it('FR-HIS-005..007: sửa lời gốc / bản dịch → lưu, đánh dấu đã sửa, tìm theo nội dung mới; rỗng = bỏ bản sửa', () => {
    const a = meeting('Họp A');
    const s = segment(a, '見積', 'Ước tính');
    const t1 = svc.editText(s.id, '見積書');
    expect(t1).toMatchObject({ text: '見積書', textEdited: true, translationEdited: false });
    const t2 = svc.editTranslation(s.id, '  Báo giá  ');
    expect(t2).toMatchObject({ translation: 'Báo giá', translationEdited: true });
    expect(svc.list({ keyword: 'báo giá' }).map((m) => m.id)).toEqual([a]);
    expect(svc.editTranslation(s.id, '')).toMatchObject({ translation: 'Ước tính', translationEdited: false });
    expect(svc.editText(999, 'x')).toBeNull();
    expect(svc.editText(s.id, 42)).toBeNull();
  });

  it('FR-HIS-008: sửa thông tin cuộc họp; tên rỗng bị từ chối', () => {
    const a = meeting('Họp A');
    expect(svc.updateInfo(a, { name: '  ', customer: '', participants: '', topic: '' })).toEqual({
      ok: false,
      reason: 'empty-name',
    });
    const r = svc.updateInfo(a, { name: 'Họp mới', customer: 'ABC', participants: ' ', topic: 'Báo giá' });
    expect(r).toMatchObject({
      ok: true,
      meeting: { name: 'Họp mới', customer: 'ABC', participants: null, topic: 'Báo giá' },
    });
    expect(svc.updateInfo('khong-co', { name: 'x', customer: '', participants: '', topic: '' })).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });

  it('FR-HIS-010, 012: xóa nhiều cuộc họp kèm bản ghi, ghi chú, memo; không xóa cuộc họp Đang họp / Tạm dừng', async () => {
    const a = meeting('A');
    const b = meeting('B', { status: 'interrupted' });
    const live = meeting('C', { status: 'active' });
    segment(a, '文', 'Câu');
    repos.notes.add(a, 0, 'ghi chú');
    repos.memos.saveGenerated(a, '{}');
    expect(await svc.delete([a, live])).toEqual({ ok: false, reason: 'in-progress' });
    expect(repos.meetings.get(a)).not.toBeNull();
    expect(await svc.delete([a, b])).toEqual({ ok: true, deleted: 2 });
    expect(forgotten).toEqual([a, b]);
    expect(repos.segments.listByMeeting(a)).toEqual([]);
    expect(repos.notes.list(a)).toEqual([]);
    expect(repos.memos.get(a)).toBeNull();
    expect(svc.list({}).map((m) => m.id)).toEqual([live]);
    expect(await svc.delete([])).toEqual({ ok: false, reason: 'invalid' });
  });

  it('FR-HIS-005: dịch lại câu bằng Claude Code → bản dịch mới thay cả bản sửa tay; lỗi thì giữ nguyên', async () => {
    const a = meeting('A');
    const s = segment(a, '見積', 'Ước tính');
    svc.editText(s.id, '見積書');
    svc.editTranslation(s.id, 'Bản tự sửa');
    const events: MeetingLiveEvent[] = [];
    let fail = false;
    const runner = new FakeClaudeCodeRunner((prompt) => {
      if (fail) return 'not-logged-in';
      const items = (JSON.parse(prompt) as { items: { id: number; src: string; translation: string }[] }).items;
      return { results: items.map((i) => ({ id: i.id, status: 'fixed', translation: `Dịch lại: ${i.src}` })) };
    });
    const q = new VerifyQueue({
      repos,
      runner,
      emit: (e) => events.push(e),
      setTimer: () => 0,
      clearTimer: () => undefined,
    });
    const sent = () =>
      JSON.parse(runner.calls.at(-1)?.prompt ?? '{}') as { items: { src: string; translation: string }[] };
    const r = await q.retranslate(s.id);
    expect(sent().items).toEqual([{ id: s.id, src: '見積書', translation: '' }]);
    expect(r).toMatchObject({
      ok: true,
      segment: { translation: 'Dịch lại: 見積書', translationEdited: false, verifyStatus: 'checked' },
    });
    expect(events.at(-1)).toMatchObject({ type: 'segment', fixedNow: true });
    fail = true;
    expect(await q.retranslate(s.id)).toEqual({ ok: false, code: 'not-logged-in' });
    expect(repos.segments.require(s.id).translation).toBe('Dịch lại: 見積書');
    expect(await q.retranslate(9999)).toEqual({ ok: false, code: 'not-found' });
  });
});
