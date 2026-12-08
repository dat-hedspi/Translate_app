import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AudioSourceKind, CaptureMode } from '@shared/audio/types';
import { FRAME_SAMPLES } from '@shared/audio/types';
import type { StartCaptureResult } from '@shared/ipc-contract';
import type { MeetingLiveEvent, SessionResult } from '@shared/meeting-live';
import { TypedEmitter } from '../../src/main/audio/emitter';
import { classifyLang, MeetingSessionManager } from '../../src/main/meeting/meeting-session';
import { FakeSttProvider, parseSttScript } from '../../src/main/providers/stt/fake';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';
import type { Meeting } from '../../src/main/storage/types';
import { meetingScript, meetingSentences } from '../fixtures/meeting-script';

class FakeAudio extends TypedEmitter<{
  frame: { kind: AudioSourceKind; pcm: Int16Array };
  'device-lost': { kind: AudioSourceKind };
}> {
  starts: CaptureMode[] = [];
  stops = 0;
  running = false;
  fail = false;

  async start(req: { mode: CaptureMode }): Promise<StartCaptureResult> {
    this.starts.push(req.mode);
    if (this.fail) return { ok: false, issues: [{ source: 'mic', reason: 'mic-denied' }] };
    this.running = true;
    return { ok: true, rendererCaptures: req.mode === 'both' ? ['mic', 'system'] : [req.mode] };
  }
  async stop(): Promise<void> {
    this.stops++;
    this.running = false;
  }
  /** Đẩy `seconds` giây âm thanh im lặng qua các kênh đang chạy. */
  feed(kind: AudioSourceKind, seconds: number): void {
    if (!this.running) return;
    for (let i = 0; i < Math.round(seconds * 10); i++) this.emit('frame', { kind, pcm: new Int16Array(FRAME_SAMPLES) });
  }
  lose(kind: AudioSourceKind): void {
    this.emit('device-lost', { kind });
  }
}

let dir: string;
let db: Database;
let repos: Repositories;
let audio: FakeAudio;
let provider: FakeSttProvider;
let hasKey: boolean;
let clock: number;
let events: MeetingLiveEvent[];
let mgr: MeetingSessionManager;
let timers: (() => void)[];

function newMeeting(over: Partial<Meeting> = {}): Meeting {
  return repos.meetings.create({
    name: 'Họp thử',
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: 'mic',
    status: 'active',
    ...over,
  });
}

function ok(r: SessionResult) {
  if (!r.ok) throw new Error(`session: ${r.reason}`);
  return r;
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-session-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  clock = 1_000_000;
  repos = createRepositories(db, () => clock);
  audio = new FakeAudio();
  provider = new FakeSttProvider(parseSttScript(meetingScript()), 0.2);
  hasKey = true;
  events = [];
  timers = [];
  mgr = new MeetingSessionManager({
    repos,
    audio,
    createProvider: () => (hasKey ? provider : null),
    emit: (e) => events.push(e),
    now: () => clock,
    setTimer: (fn) => {
      timers.push(fn);
      return timers.length;
    },
    clearTimer: () => undefined,
    sleep: () => Promise.resolve(),
  });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('C07: phiên họp realtime với FakeStt', () => {
  it('AT-C07: kịch bản 20 câu → đủ 20 câu trong CSDL, đúng người nói, nguồn âm, câu khác ngôn ngữ "Không dịch"', async () => {
    const m = newMeeting();
    const r = ok(await mgr.open(m.id));
    expect(r.capture).toEqual({ ok: true, rendererCaptures: ['mic'] });
    expect(provider.lastOptions).toMatchObject({
      languages: ['ja-JP', 'vi-VN'],
      translation: { type: 'two_way', languageA: 'ja-JP', languageB: 'vi-VN' },
    });
    audio.feed('mic', 5);
    await mgr.end(m.id);

    const segs = repos.segments.listByMeeting(m.id);
    const want = meetingSentences();
    expect(segs).toHaveLength(20);
    segs.forEach((s, i) => {
      const w = want[i];
      if (!w) throw new Error('thiếu câu');
      expect(s.text).toBe(w.text);
      expect(s.sourceChannel).toBe('mic');
      expect(s.speakerLabel).toBe(w.speaker === null ? null : `mic:${w.speaker}`);
      expect(s.lowConfidence).toBe(w.n === 11);
      if (w.lang === 'ja-JP') {
        expect(s.translationState).toBe('done');
        expect(s.translation).toBe(w.translation);
      } else {
        expect(s.translationState).toBe('skipped');
        expect(s.translation).toBeNull();
      }
    });
    expect(repos.meetings.require(m.id).status).toBe('ended');
  });

  it('FR-TRN-002, 006: phát câu tạm, bản dịch tạm, rồi câu chốt và bản dịch chốt', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    audio.feed('mic', 0.2);
    const types = events.map((e) => e.type);
    expect(types).toContain('partial');
    expect(types).toContain('segment');
    expect(events.find((e) => e.type === 'partial' && e.text !== '')).toMatchObject({ channel: 'mic', text: '文1' });
    expect(events.find((e) => e.type === 'translation-draft')).toMatchObject({ text: 'Câu' });
    const last = events.filter((e) => e.type === 'segment').at(-1);
    expect(last).toMatchObject({ segment: { translationState: 'done', translation: 'Câu dịch 1.' } });
  });

  it('FR-MEET-009..011: tạm dừng dừng thu âm và phiên STT, tiếp tục ghi tiếp cùng cuộc họp', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    clock += 1000;
    audio.feed('mic', 0.5); // 2 câu đầu
    const paused = ok(await mgr.pause(m.id));
    expect(paused.meeting.status).toBe('paused');
    expect(audio.running).toBe(false);
    expect(paused.capture).toBeNull();
    const countAtPause = repos.segments.listByMeeting(m.id).length;
    audio.feed('mic', 2); // không có âm thanh nào được gửi
    expect(repos.segments.listByMeeting(m.id)).toHaveLength(countAtPause);

    clock += 60_000; // thời gian tạm dừng không được tính
    const resumed = ok(await mgr.resume(m.id));
    expect(resumed.meeting.status).toBe('active');
    expect(resumed.capture).toEqual({ ok: true, rendererCaptures: ['mic'] });
    audio.feed('mic', 0.2);
    const segs = repos.segments.listByMeeting(m.id);
    expect(segs.length).toBeGreaterThan(countAtPause);
    const lastStart = segs.at(-1)?.tStartMs ?? -1;
    expect(lastStart).toBeGreaterThanOrEqual(1000); // nối tiếp sau 1 giây đã họp
    expect(lastStart).toBeLessThan(2000);
    expect(repos.events.list(m.id).map((e) => [e.type, e.tMs])).toEqual([
      ['pause', 1000],
      ['resume', 1000],
    ]);
  });

  it('chuyển trạng thái không hợp lệ bị từ chối', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    expect(await mgr.resume(m.id)).toEqual({ ok: false, reason: 'invalid-state' });
    await mgr.pause(m.id);
    expect(await mgr.pause(m.id)).toEqual({ ok: false, reason: 'invalid-state' });
    expect(await mgr.pause('khác')).toEqual({ ok: false, reason: 'not-found' });
  });

  it('FR-MEET-012: đảo chiều ghi sự kiện, câu sau theo chiều mới, câu cũ giữ nguyên', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    audio.feed('mic', 0.2); // câu 1 (ja) đã dịch
    const r = ok(await mgr.swap(m.id));
    expect([r.meeting.sourceLang, r.meeting.targetLang]).toEqual(['vi-VN', 'ja-JP']);
    audio.feed('mic', 0.6); // câu 2, 3 (ja) giờ là ngôn ngữ đích; câu 4 (vi) giờ là nguồn
    const segs = repos.segments.listByMeeting(m.id);
    expect(segs[0]).toMatchObject({ translationState: 'done', translation: 'Câu dịch 1.' });
    expect(segs[1]).toMatchObject({ translationState: 'skipped', translation: null });
    expect(segs[3]).toMatchObject({ lang: 'vi-VN', translationState: 'done', translation: '訳4。' });
    expect(repos.events.list(m.id)[0]?.type).toBe('swap-direction');
  });

  it('FR-MEET-013, FR-SPK-004: đổi sang "Cả hai" không ngắt cuộc họp, mỗi kênh một phiên, ghi nguồn âm từng câu', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    const r = ok(await mgr.changeSource(m.id, { audioMode: 'both', micDeviceId: 'mic-2' }));
    expect(r.meeting.status).toBe('active');
    expect(r.capture).toEqual({ ok: true, rendererCaptures: ['mic', 'system'] });
    expect(repos.meetings.require(m.id)).toMatchObject({ audioMode: 'both', micDeviceId: 'mic-2' });
    audio.feed('system', 0.2);
    audio.feed('mic', 0.2);
    const segs = repos.segments.listByMeeting(m.id);
    // Hai kênh dùng chung kịch bản giả nên câu micro trùng câu âm thanh hệ thống: bị lọc, giữ câu hệ thống (ADR-002, C09).
    expect(segs.map((s) => [s.sourceChannel, s.speakerLabel])).toEqual([['system', 'system:1']]);
    expect(events.filter((e) => e.type === 'segment-removed')).toHaveLength(1);
    expect(repos.events.list(m.id).map((e) => e.type)).toEqual(['source-change']);
    expect(await mgr.changeSource(m.id, { audioMode: 'loa' })).toEqual({ ok: false, reason: 'invalid-state' });
  });

  it('FR-MEET-014: kết thúc chốt các câu còn chờ dịch là "Chưa dịch"', async () => {
    provider = new FakeSttProvider(
      parseSttScript({
        events: [{ at: 0.1, type: 'final', segmentId: 'a', text: 'まだです。', lang: 'ja-JP', tStart: 0, tEnd: 0.1 }],
      }),
    );
    const m = newMeeting();
    await mgr.open(m.id);
    audio.feed('mic', 0.2);
    const ended = await mgr.end(m.id);
    expect(ended?.status).toBe('ended');
    expect(repos.segments.listByMeeting(m.id)[0]?.translationState).toBe('failed');
    expect(audio.running).toBe(false);
    expect(mgr.hasOpenMeeting()).toBe(false);
  });

  it('AT-C09, FR-CFG-006: Soniox từ chối key (401) → Gián đoạn, báo lỗi "auth"; Tiếp tục mở lại phiên', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    provider.lastSession?.failWith({ code: 'auth', message: '401' });
    await mgr.swap('chờ'); // thao tác rỗng để chờ interrupt chạy xong
    expect(repos.meetings.require(m.id).status).toBe('interrupted');
    expect(events).toContainEqual({ type: 'error', meetingId: m.id, code: 'auth' });
    expect(audio.running).toBe(false);
    expect(ok(await mgr.resume(m.id)).meeting.status).toBe('active');
  });

  it('mất thiết bị thu → Gián đoạn', async () => {
    const m = newMeeting();
    await mgr.open(m.id);
    audio.lose('mic');
    await mgr.swap('chờ');
    expect(repos.meetings.require(m.id).status).toBe('interrupted');
    expect(events).toContainEqual({ type: 'error', meetingId: m.id, code: 'device-lost' });
  });

  it('không có key → không thu âm, cuộc họp Gián đoạn', async () => {
    hasKey = false;
    const m = newMeeting();
    expect(await mgr.open(m.id)).toEqual({ ok: false, reason: 'no-key' });
    expect(audio.starts).toEqual([]);
    expect(repos.meetings.require(m.id).status).toBe('interrupted');
  });

  it('không mở được nguồn âm → trả lỗi quyền, cuộc họp Gián đoạn', async () => {
    audio.fail = true;
    const m = newMeeting();
    const r = ok(await mgr.open(m.id));
    expect(r.capture).toMatchObject({ ok: false });
    expect(r.meeting.status).toBe('interrupted');
  });

  it('mở cuộc họp đang tạm dừng thì không thu âm; không mở được cuộc họp thứ hai hoặc đã kết thúc', async () => {
    const m = newMeeting({ status: 'paused' });
    const r = ok(await mgr.open(m.id));
    expect(r.capture).toBeNull();
    expect(audio.starts).toEqual([]);
    expect(mgr.hasOpenMeeting()).toBe(true);
    const other = newMeeting();
    expect(await mgr.open(other.id)).toEqual({ ok: false, reason: 'busy' });
    await mgr.end(m.id);
    expect(await mgr.open(m.id)).toEqual({ ok: false, reason: 'ended' });
  });

  it('FR-GLO-008: sửa từ điển trong lúc họp → mở lại phiên với danh sách từ mới', async () => {
    const g = repos.glossaries.create('Dự án');
    repos.glossaries.addTerm(g.id, { src: '見積', srcLang: 'ja-JP', vi: 'báo giá' });
    const m = newMeeting();
    repos.glossaries.setMeetingGlossaries(m.id, [g.id]);
    await mgr.open(m.id);
    expect(provider.lastOptions?.phraseList).toEqual(['見積']);
    const first = provider.lastSession;
    repos.glossaries.addTerm(g.id, { src: '納期', srcLang: 'ja-JP', vi: 'hạn giao' });
    await mgr.refreshGlossary();
    expect(provider.lastSession).not.toBe(first);
    expect([...(provider.lastOptions?.phraseList ?? [])].sort()).toEqual(['納期', '見積'].sort());
    expect(repos.meetings.require(m.id).status).toBe('active');
  });

  it('FR-TRN-009: phân loại ngôn ngữ của câu', () => {
    expect(classifyLang('ja-JP', 'ja-JP', 'vi-VN')).toBe('source');
    expect(classifyLang('ja', 'ja-JP', 'vi-VN')).toBe('source');
    expect(classifyLang('vi-VN', 'ja-JP', 'vi-VN')).toBe('target');
    expect(classifyLang('en-US', 'ja-JP', 'vi-VN')).toBe('other');
    expect(classifyLang(null, 'ja-JP', 'vi-VN')).toBe('source');
  });
});
