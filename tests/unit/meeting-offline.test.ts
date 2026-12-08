import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FRAME_SAMPLES, TARGET_SAMPLE_RATE, type AudioSourceKind, type CaptureMode } from '@shared/audio/types';
import type { StartCaptureResult } from '@shared/ipc-contract';
import type { MeetingLiveEvent } from '@shared/meeting-live';
import { TypedEmitter } from '../../src/main/audio/emitter';
import { isEcho, similarity } from '../../src/main/meeting/echo-filter';
import { AudioHoldBuffer } from '../../src/main/meeting/hold-buffer';
import { MeetingSessionManager } from '../../src/main/meeting/meeting-session';
import type { SttError, SttEvent, SttProvider, SttSession } from '../../src/main/providers/stt/types';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

/**
 * AT-C09: mất kết nối với Fake. Mỗi khung 100 ms mang số thứ tự toàn cục k (mọi mẫu = k); phiên giả chốt một câu
 * "文{k/10}です。" khi gặp khung k chia hết cho 10, nên câu thứ n luôn bắt đầu ở mốc (10n − 1) × 100 ms của cuộc họp.
 */
class ToneSession extends TypedEmitter<{ event: SttEvent; error: SttError }> implements SttSession {
  private samples = 0;
  private stopped = false;
  writes = 0;

  constructor(private readonly failAfter: number | null) {
    super();
  }
  write(pcm: Int16Array): void {
    if (this.stopped) throw new Error('stopped');
    this.writes++;
    this.samples += pcm.length;
    if (this.failAfter !== null && this.writes === this.failAfter) {
      this.emit('error', { code: 'network', message: 'x' });
      return;
    }
    const k = pcm[0] ?? 0;
    if (k > 0 && k % 10 === 0) {
      const t = this.samples / TARGET_SAMPLE_RATE;
      const n = k / 10;
      const base = { segmentId: `s${n}`, lang: 'ja-JP', speaker: '1', confidence: 0.9, tStart: t - 0.1, tEnd: t };
      this.emit('event', { type: 'final', text: `文${n}です。`, ...base });
      this.emit('event', { type: 'translation', finalText: `Câu ${n}.`, pendingText: '', lang: 'vi' });
    }
  }
  async stop(): Promise<void> {
    this.stopped = true;
  }
  onEvent(l: (e: SttEvent) => void) {
    return this.on('event', l);
  }
  onError(l: (e: SttError) => void) {
    return this.on('error', l);
  }
  fail(code: SttError['code']): void {
    this.emit('error', { code, message: 'x' });
  }
}

class ToneProvider implements SttProvider {
  readonly name = 'tone';
  online = true;
  sessions: ToneSession[] = [];
  /** Phiên thứ n (đếm từ 1) lỗi mạng sau `after` khung. */
  failPlan: { session: number; after: number } | null = null;

  async start(): Promise<SttSession> {
    if (!this.online) throw new Error('offline');
    const n = this.sessions.length + 1;
    const s = new ToneSession(this.failPlan?.session === n ? this.failPlan.after : null);
    this.sessions.push(s);
    return s;
  }
  /** Mất mạng: không mở được phiên mới, phiên đang chạy báo lỗi mạng. */
  goOffline(): void {
    this.online = false;
    this.sessions.at(-1)?.fail('network');
  }
}

class FakeAudio extends TypedEmitter<{
  frame: { kind: AudioSourceKind; pcm: Int16Array };
  'device-lost': { kind: AudioSourceKind };
}> {
  running = false;
  async start(req: { mode: CaptureMode }): Promise<StartCaptureResult> {
    this.running = true;
    return { ok: true, rendererCaptures: req.mode === 'both' ? ['mic', 'system'] : [req.mode] };
  }
  async stop(): Promise<void> {
    this.running = false;
  }
  frame(kind: AudioSourceKind, pcm: Int16Array): void {
    this.emit('frame', { kind, pcm });
  }
  lose(kind: AudioSourceKind): void {
    this.emit('device-lost', { kind });
  }
}

let dir: string;
let db: Database;
let repos: Repositories;
let audio: FakeAudio;
let provider: ToneProvider;
let clock: number;
let k: number;
let events: MeetingLiveEvent[];
let timers: (() => void)[];
let mgr: MeetingSessionManager;

/** Đẩy n khung (100 ms) có số thứ tự tăng dần; đồng hồ chạy theo. */
function push(n: number, kind: AudioSourceKind = 'mic', silent = false) {
  for (let i = 0; i < n; i++) {
    k++;
    clock += 100;
    if (audio.running) audio.frame(kind, new Int16Array(FRAME_SAMPLES).fill(silent ? 0 : k));
  }
}

/** Chờ hàng đợi thao tác của phiên họp chạy hết. */
const settle = () => mgr.swap('không-có');

async function fireTimer() {
  const t = timers.shift();
  expect(t).toBeDefined();
  t?.();
  await settle();
}

function newMeeting(mode: CaptureMode = 'mic') {
  return repos.meetings.create({
    name: 'Họp thử C09',
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: mode,
    status: 'active',
  }).id;
}

const lastConnection = () => events.filter((e) => e.type === 'connection').at(-1);
const texts = (id: string) => repos.segments.listByMeeting(id).map((s) => s.text);
const sentences = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => `文${from + i}です。`);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-offline-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  clock = 5_000_000;
  k = 0;
  repos = createRepositories(db, () => clock);
  audio = new FakeAudio();
  provider = new ToneProvider();
  events = [];
  timers = [];
  mgr = new MeetingSessionManager({
    repos,
    audio,
    createProvider: () => provider,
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

// Ca mất mạng 2 / 12 phút đẩy hàng nghìn khung qua CSDL: máy CI Windows chậm hơn nhiều so với máy dev.
describe('AT-C09: mất kết nối, giữ tạm, dịch bù', { timeout: 60_000 }, () => {
  it('FR-TRN-012, 014, 015: mất mạng 2 phút → vẫn thu, giữ tạm; có mạng lại đủ câu, đúng mốc thời gian, xóa âm thanh tạm', async () => {
    const id = newMeeting();
    await mgr.open(id);
    push(50); // câu 1..5 trực tiếp
    provider.goOffline();
    await settle();
    expect(repos.meetings.require(id).status).toBe('active'); // không Gián đoạn
    expect(lastConnection()).toMatchObject({ online: false, catchingUp: false });

    push(1200); // 2 phút mất mạng: câu 6..125 nằm trong âm thanh tạm
    expect(texts(id)).toHaveLength(5);
    expect(lastConnection()).toMatchObject({ online: false, full: false });
    expect((lastConnection() as { heldMs: number }).heldMs).toBeGreaterThanOrEqual(115_000);

    await fireTimer(); // thử lại: vẫn mất mạng
    expect(timers).toHaveLength(1);
    provider.online = true;
    await fireTimer(); // có mạng: mở phiên trực tiếp, dịch bù nền
    await mgr.whenCaughtUp(id);
    push(50); // câu 126..130 trực tiếp sau khi có mạng

    const segs = repos.segments.listByMeeting(id);
    expect(segs.map((s) => s.text)).toEqual(sentences(1, 130));
    expect(segs.map((s) => s.tStartMs)).toEqual(sentences(1, 130).map((_, i) => (10 * (i + 1) - 1) * 100));
    expect(segs.every((s) => s.translationState === 'done')).toBe(true);
    expect(segs[60]?.translation).toBe('Câu 61.');
    expect(repos.events.list(id).map((e) => e.type)).toEqual(['disconnect', 'reconnect']);
    expect(lastConnection()).toMatchObject({ online: true, heldMs: 0, catchingUp: false });
    // Câu dịch bù được phát cho renderer để chèn đúng chỗ.
    expect(events.some((e) => e.type === 'segment' && e.segment.text === '文61です。')).toBe(true);
    expect(events.some((e) => e.type === 'partial' && e.text.includes('61'))).toBe(false);
  });

  it('FR-TRN-017, NFR-REL-002: mất mạng 12 phút → giữ 10 phút đầu, cảnh báo, ghi khoảng trống đúng thời lượng', async () => {
    const id = newMeeting();
    await mgr.open(id);
    push(50);
    provider.goOffline();
    await settle();
    push(7200); // 12 phút
    expect(lastConnection()).toMatchObject({ online: false, full: true, gapFromMs: 5000 + 600_000 });
    provider.online = true;
    await fireTimer();
    await mgr.whenCaughtUp(id);

    const got = texts(id);
    expect(got).toEqual([...sentences(1, 5), ...sentences(6, 605)]); // 10 phút đầu được dịch bù
    const gap = repos.events.list(id).find((e) => e.type === 'gap');
    expect(gap).toMatchObject({ tMs: 605_000 });
    expect(JSON.parse(gap?.dataJson ?? '{}')).toEqual({ fromMs: 605_000, toMs: 725_000 });
    push(10);
    expect(texts(id).at(-1)).toBe('文726です。'); // câu sau khi có mạng đúng mốc 12 phút sau
  });

  it('FR-TRN-016: kết thúc khi đang mất mạng → vẫn dịch bù khi có mạng; whenCaughtUp (memo) chờ tới lúc đó', async () => {
    const id = newMeeting();
    await mgr.open(id);
    provider.goOffline();
    await settle();
    push(300);
    await mgr.end(id);
    let done = false;
    void mgr.whenCaughtUp(id).then(() => (done = true));
    await settle();
    expect(done).toBe(false);
    expect(repos.meetings.require(id).status).toBe('ended');
    // Còn âm thanh chờ dịch bù nhưng vẫn mất mạng: không được báo "đã có mạng".
    expect(lastConnection()).toMatchObject({ online: false });
    expect((lastConnection() as { heldMs: number }).heldMs).toBe(30_000);
    provider.online = true;
    while (!done && timers.length > 0) await fireTimer();
    await mgr.whenCaughtUp(id);
    expect(texts(id)).toEqual(sentences(1, 30));
  });

  it('dịch bù bị ngắt giữa chừng → lần sau gửi lại, không chèn trùng câu', async () => {
    const id = newMeeting();
    await mgr.open(id);
    provider.goOffline();
    await settle();
    push(300);
    provider.online = true;
    // phiên 1 = trực tiếp ban đầu; phiên 2 = trực tiếp sau khi nối lại; phiên 3 = dịch bù, lỗi sau 155 khung.
    provider.failPlan = { session: 3, after: 155 };
    await fireTimer();
    while (timers.length === 0) await new Promise((r) => setTimeout(r, 0)); // dịch bù lỗi → hẹn thử lại
    expect(texts(id)).toEqual(sentences(1, 15));
    await fireTimer(); // thử dịch bù lại
    await mgr.whenCaughtUp(id);
    expect(texts(id)).toEqual(sentences(1, 30));
  });

  it('FR-TRN-014: bắt đầu họp khi không có mạng → vẫn Đang họp, giữ tạm âm thanh', async () => {
    provider.online = false;
    const id = newMeeting();
    const r = await mgr.open(id);
    expect(r).toMatchObject({ ok: true, meeting: { status: 'active' } });
    push(100);
    expect(lastConnection()).toMatchObject({ online: false });
    provider.online = true;
    await fireTimer();
    await mgr.whenCaughtUp(id);
    expect(texts(id)).toEqual(sentences(1, 10));
  });

  it('NFR-SEC-005: thoát app khi còn âm thanh tạm → xóa khỏi bộ nhớ, không còn hẹn giờ thử lại', async () => {
    const id = newMeeting();
    await mgr.open(id);
    provider.goOffline();
    await settle();
    push(100);
    await mgr.shutdown();
    let idle = false;
    void mgr.whenCaughtUp(id).then(() => (idle = true));
    await new Promise((r) => setTimeout(r, 0));
    expect(idle).toBe(true);
  });

  it('FR-AUD-005: im lặng 30 giây → cảnh báo một lần; có tiếng lại → tắt cảnh báo', async () => {
    const id = newMeeting();
    await mgr.open(id);
    push(299, 'mic', true);
    expect(events.filter((e) => e.type === 'silence')).toHaveLength(0);
    push(10, 'mic', true);
    expect(events.filter((e) => e.type === 'silence')).toEqual([{ type: 'silence', meetingId: id, silent: true }]);
    push(50, 'mic', true);
    expect(events.filter((e) => e.type === 'silence')).toHaveLength(1);
    push(1);
    expect(events.filter((e) => e.type === 'silence').at(-1)).toEqual({
      type: 'silence',
      meetingId: id,
      silent: false,
    });
  });

  it('FR-AUD-006: mất micro → Gián đoạn, báo lỗi, giữ phần đã ghi', async () => {
    const id = newMeeting();
    await mgr.open(id);
    push(20);
    audio.lose('mic');
    await settle();
    expect(repos.meetings.require(id).status).toBe('interrupted');
    expect(events).toContainEqual({ type: 'error', meetingId: id, code: 'device-lost' });
    expect(texts(id)).toEqual(sentences(1, 2));
  });
});

describe('ADR-002: lọc câu trùng giữa micro và âm thanh hệ thống', () => {
  it('giống nhau, cách ≤ 2 giây → trùng; khác nội dung hoặc quá xa → không', () => {
    expect(similarity('見積は来週送ります。', '見積は来週送ります')).toBe(1);
    expect(similarity('Tôi sẽ gửi báo giá vào thứ Sáu.', 'tôi sẽ gửi báo giá vào thứ sáu')).toBe(1);
    expect(
      isEcho({ tStartMs: 1000, text: '見積は来週送ります。' }, { tStartMs: 2500, text: '見積は来週送りますね' }),
    ).toBe(true);
    expect(
      isEcho({ tStartMs: 1000, text: '見積は来週送ります。' }, { tStartMs: 4000, text: '見積は来週送ります。' }),
    ).toBe(false);
    expect(isEcho({ tStartMs: 1000, text: 'Xin chào anh.' }, { tStartMs: 1200, text: 'Hẹn gặp lại.' })).toBe(false);
  });

  it('câu micro tới trước rồi câu hệ thống trùng → xóa câu micro; câu micro tới sau → bỏ', async () => {
    const id = newMeeting('both');
    await mgr.open(id);
    push(10, 'mic'); // câu 1 từ micro
    k -= 10; // âm thanh hệ thống phát cùng nội dung
    clock -= 1000;
    push(10, 'system');
    expect(repos.segments.listByMeeting(id).map((s) => s.sourceChannel)).toEqual(['system']);
    expect(events.filter((e) => e.type === 'segment-removed')).toHaveLength(1);
    push(10, 'system'); // câu 2 từ hệ thống
    k -= 10;
    clock -= 1000;
    push(10, 'mic'); // micro thu lại câu 2
    expect(repos.segments.listByMeeting(id).map((s) => [s.sourceChannel, s.text])).toEqual([
      ['system', '文1です。'],
      ['system', '文2です。'],
    ]);
  });
});

describe('AudioHoldBuffer', () => {
  it('đầy thì từ chối khung mới; wipe ghi đè 0 rồi bỏ', () => {
    const b = new AudioHoldBuffer(1000);
    const frame = new Int16Array(FRAME_SAMPLES).fill(7);
    for (let i = 0; i < 10; i++) expect(b.push(frame)).toBe(true);
    expect(b.full).toBe(true);
    expect(b.push(frame)).toBe(false);
    const held = b.frames()[0] as Int16Array;
    b.wipe();
    expect(held.every((v) => v === 0)).toBe(true);
    expect(b.durationMs).toBe(0);
  });
});
