import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MeetingLiveEvent } from '@shared/meeting-live';
import { FakeClaudeCodeRunner, type ClaudeErrorCode } from '../../src/main/claude/claude-code-runner';
import { VerifyQueue } from '../../src/main/meeting/verify-queue';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

let dir: string;
let db: Database;
let repos: Repositories;
let meetingId: string;
let events: MeetingLiveEvent[];
let timers: (() => void)[];

interface Payload {
  items: { id: number; src: string; translation: string }[];
  context: { src: string }[];
  glossary: { src: string; target: string }[];
  meeting: { topic: string };
}

/** Claude giả: câu có chữ "sai" thì sửa, còn lại giữ nguyên. */
const fixWrong = (prompt: string) => ({
  results: (JSON.parse(prompt) as Payload).items.map((i) =>
    i.translation.includes('sai')
      ? { id: i.id, status: 'fixed', translation: i.translation.replace('sai', 'đúng') }
      : { id: i.id, status: 'ok', translation: i.translation },
  ),
});

function queue(respond: (prompt: string, call: number) => unknown | ClaudeErrorCode) {
  const runner = new FakeClaudeCodeRunner(respond);
  const q = new VerifyQueue({
    repos,
    runner,
    emit: (e) => events.push(e),
    setTimer: (fn) => {
      timers.push(fn);
      return timers.length;
    },
    clearTimer: () => undefined,
  });
  return { q, runner };
}

function addSegments(n: number, translation = (i: number) => `Bản dịch ${i}.`) {
  const ids: number[] = [];
  const base = repos.segments.listByMeeting(meetingId).length;
  for (let i = base + 1; i <= base + n; i++) {
    ids.push(
      repos.segments.insertFinal({
        meetingId,
        tStartMs: i * 1000,
        tEndMs: i * 1000 + 500,
        sourceChannel: 'mic',
        speakerLabel: 'mic:1',
        lang: 'ja-JP',
        text: `文${i}。`,
        translation: translation(i),
      }).id,
    );
  }
  return ids;
}

const settle = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-verify-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
  meetingId = repos.meetings.create({
    name: 'H',
    topic: 'Báo giá dự án',
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: 'mic',
  }).id;
  events = [];
  timers = [];
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('AT-C19: kiểm tra bản dịch theo ngữ cảnh', () => {
  it('FR-TRN-019: đủ 8 câu thì gửi một lô → đúng 8 kết quả; "fixed" đổi bản dịch trong CSDL và phát sự kiện UI', async () => {
    const ids = addSegments(8, (i) => (i === 3 ? 'Câu sai 3.' : `Bản dịch ${i}.`));
    const { q, runner } = queue(fixWrong);
    q.notify(meetingId);
    await q.finish(meetingId);
    expect(runner.calls).toHaveLength(1);
    expect((JSON.parse(runner.calls[0]?.prompt ?? '') as Payload).items).toHaveLength(8);
    const segs = repos.segments.listByMeeting(meetingId);
    expect(segs.map((s) => s.verifyStatus)).toEqual(['checked', 'checked', 'fixed', ...Array(5).fill('checked')]);
    expect(segs[2]).toMatchObject({ translation: 'Câu đúng 3.', translationMt: 'Câu sai 3.' });
    const fixedEvent = events.find((e) => e.type === 'segment' && e.segment.id === ids[2]);
    expect(fixedEvent).toMatchObject({
      fixedNow: true,
      segment: { verifyStatus: 'fixed', translation: 'Câu đúng 3.' },
    });
    expect(events.filter((e) => e.type === 'segment')).toHaveLength(8);
  });

  it('FR-TRN-019: chưa đủ 8 câu thì chờ hẹn giờ 20 giây', async () => {
    addSegments(3);
    const { q, runner } = queue(fixWrong);
    q.notify(meetingId);
    expect(runner.calls).toHaveLength(0);
    expect(timers).toHaveLength(1);
    q.notify(meetingId); // không đặt thêm hẹn giờ
    expect(timers).toHaveLength(1);
    timers[0]?.();
    await settle();
    await settle();
    expect(runner.calls).toHaveLength(1);
    expect(repos.segments.listUnverified(meetingId)).toHaveLength(0);
  });

  it('FR-TRN-007: gửi kèm chủ đề, từ điển, các câu trước làm ngữ cảnh', async () => {
    const g = repos.glossaries.create('Dự án');
    repos.glossaries.addTerm(g.id, { src: '見積', srcLang: 'ja-JP', vi: 'báo giá' });
    repos.glossaries.addTerm(g.id, { src: '納期', srcLang: 'ja-JP', en: 'deadline' }); // không có tiếng Việt
    repos.glossaries.setMeetingGlossaries(meetingId, [g.id]);
    addSegments(3);
    const { q, runner } = queue(fixWrong);
    await q.finish(meetingId);
    addSegments(2);
    const q2 = queue(fixWrong);
    await q2.q.finish(meetingId);
    const p = JSON.parse(q2.runner.calls[0]?.prompt ?? '') as Payload;
    expect(p.meeting.topic).toBe('Báo giá dự án');
    expect(p.glossary).toEqual([{ src: '見積', target: 'báo giá' }]);
    expect(p.context.map((c) => c.src)).toEqual(['文1。', '文2。', '文3。']);
    expect(runner.calls[0]?.system).toContain('Chỉ sửa khi');
  });

  it('FR-TRN-022: câu người dùng đã sửa tay không bị đổi, kể cả khi sửa trong lúc Claude đang kiểm tra', async () => {
    const ids = addSegments(8, () => 'Câu sai.');
    repos.segments.editTranslation(ids[0] ?? 0, 'Bản người dùng 1');
    const { q } = queue((prompt) => {
      repos.segments.editTranslation(ids[1] ?? 0, 'Bản người dùng 2'); // sửa giữa chừng
      return fixWrong(prompt);
    });
    await q.finish(meetingId);
    const [a, b] = repos.segments.listByMeeting(meetingId);
    expect(a).toMatchObject({
      verifyStatus: 'unchecked',
      translationEdited: 'Bản người dùng 1',
      translation: 'Câu sai.',
    });
    expect(b?.translationEdited).toBe('Bản người dùng 2');
    expect(b?.translation).toBe('Câu sai.');
    expect(events.find((e) => e.type === 'segment' && e.segment.id === ids[1])).toMatchObject({ fixedNow: false });
  });

  it('FR-TRN-021: hết hạn mức → báo một lần, mọi câu sau giữ "chưa kiểm tra", không gửi thêm', async () => {
    addSegments(8);
    const { q, runner } = queue(() => 'quota');
    q.notify(meetingId);
    await settle();
    await settle();
    addSegments(8);
    q.notify(meetingId);
    await settle();
    expect(runner.calls).toHaveLength(1);
    expect(events.filter((e) => e.type === 'verify-error')).toEqual([
      { type: 'verify-error', meetingId, code: 'quota' },
    ]);
    expect(repos.segments.listUnverified(meetingId)).toHaveLength(16);
  });

  it('sai định dạng thì gửi lại 1 lần; vẫn sai thì giữ "chưa kiểm tra"', async () => {
    addSegments(2);
    const once = queue((prompt, call) => (call === 1 ? { wrong: true } : fixWrong(prompt)));
    await once.q.finish(meetingId);
    expect(once.runner.calls).toHaveLength(2);
    expect(repos.segments.listUnverified(meetingId)).toHaveLength(0);

    addSegments(2);
    const always = queue(() => ({ wrong: true }));
    await always.q.finish(meetingId);
    expect(always.runner.calls).toHaveLength(2);
    expect(repos.segments.listUnverified(meetingId)).toHaveLength(2);
  });

  it('FR-TRN-011 (C09): câu "Chưa dịch" gửi kèm bản dịch rỗng, Claude dịch lại → có bản dịch, "Đã kiểm tra"', async () => {
    const [a, b] = addSegments(2);
    repos.segments.setMachineTranslation(b ?? -1, 'failed');
    const edited = addSegments(1)[0] ?? -1;
    repos.segments.setMachineTranslation(edited, 'failed');
    repos.segments.editTranslation(edited, 'Người dùng tự dịch.');
    const { q, runner } = queue((prompt) => ({
      results: (JSON.parse(prompt) as Payload).items.map((i) => ({
        id: i.id,
        status: i.translation === '' ? 'fixed' : 'ok',
        translation: i.translation === '' ? `Claude dịch ${i.id}.` : i.translation,
      })),
    }));
    await q.finish(meetingId);
    const sent = (JSON.parse(runner.calls[0]?.prompt ?? '') as Payload).items;
    expect(sent.find((i) => i.id === b)?.translation).toBe('');
    expect(sent.some((i) => i.id === edited)).toBe(false); // người dùng đã sửa tay: không gửi
    expect(repos.segments.require(b ?? -1)).toMatchObject({
      translationState: 'done',
      translation: `Claude dịch ${b}.`,
      verifyStatus: 'checked',
    });
    expect(repos.segments.require(a ?? -1).verifyStatus).toBe('checked');
    expect(events.find((e) => e.type === 'segment' && e.segment.id === b)).toMatchObject({ fixedNow: true });
  });

  it('FR-TRN-022: kết thúc họp → kiểm tra bù toàn bộ câu còn lại (kể cả câu Claude bỏ sót) rồi mới xong', async () => {
    addSegments(20);
    let calls = 0;
    const { q } = queue((prompt) => {
      calls++;
      const r = fixWrong(prompt);
      // Lô đầu Claude bỏ sót câu đầu tiên.
      return calls === 1 ? { results: r.results.slice(1) } : r;
    });
    q.notify(meetingId); // 20 câu: chạy liền 2 lô, còn 4 câu chờ hẹn giờ
    await settle();
    await settle();
    await q.finish(meetingId);
    expect(repos.segments.listUnverified(meetingId)).toHaveLength(0);
  });
});
