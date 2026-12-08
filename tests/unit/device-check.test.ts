import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FRAME_SAMPLES, type AudioSourceKind, type CaptureMode } from '@shared/audio/types';
import type { DeviceTestEvent } from '@shared/device-check';
import type { StartCaptureResult } from '@shared/ipc-contract';
import { TypedEmitter } from '../../src/main/audio/emitter';
import { FakeSttProvider, parseSttScript } from '../../src/main/providers/stt/fake';
import { DeviceCheckService, TEST_SECONDS } from '../../src/main/setup/device-check';
import { SetupService } from '../../src/main/setup/setup-service';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';
import { meetingScript } from '../fixtures/meeting-script';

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
  feed(seconds: number) {
    for (let i = 0; i < seconds * 10; i++) this.emit('frame', { kind: 'mic', pcm: new Int16Array(FRAME_SAMPLES) });
  }
}

let dir: string;
let db: Database;
let repos: Repositories;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-device-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

function service(over: { busy?: boolean; key?: boolean; online?: boolean } = {}) {
  const audio = new FakeAudio();
  const events: DeviceTestEvent[] = [];
  const timers: (() => void)[] = [];
  const svc = new DeviceCheckService({
    recheckSavedKey: async () => (over.key === false ? 'missing' : 'valid'),
    checkClaudeCode: async () => ({ state: 'not-logged-in', version: null }),
    isOnline: () => over.online ?? true,
    audio,
    createProvider: () => (over.key === false ? null : new FakeSttProvider(parseSttScript(meetingScript(3, 0.2)), 0)),
    busy: () => over.busy ?? false,
    emit: (e) => events.push(e),
    setTimer: (fn) => timers.push(fn),
    clearTimer: () => undefined,
  });
  return { svc, audio, events, timers };
}

describe('AT-C15: kiểm tra thiết bị, khôi phục cuộc họp gián đoạn', () => {
  it('FR-SYS-007: báo từng mục: Internet, key Soniox, Claude Code', async () => {
    expect(await service().svc.checkConnections()).toEqual({
      internet: 'ok',
      soniox: 'valid',
      claudeCode: 'not-logged-in',
    });
    expect(await service({ online: false, key: false }).svc.checkConnections()).toMatchObject({
      internet: 'offline',
      soniox: 'missing',
    });
  });

  it('FR-SYS-006: thu thử → lời nhận dạng thử; hết giờ thì tự dừng; không chạy khi đang họp / chưa có key', async () => {
    const { svc, audio, events, timers } = service();
    const r = await svc.start({ mode: 'mic', micDeviceId: null });
    expect(r).toEqual({ ok: true, capture: { ok: true, rendererCaptures: ['mic'] }, seconds: TEST_SECONDS });
    audio.feed(1);
    expect(
      events.filter((e) => e.type === 'transcript' && e.final).map((e) => e.type === 'transcript' && e.text),
    ).toEqual(['文1です。', '文2です。', '文3です。']);
    expect(await svc.start({ mode: 'mic', micDeviceId: null })).toEqual({ ok: false, reason: 'busy' }); // đang thu
    timers[0]?.();
    await new Promise((r) => setTimeout(r, 0));
    expect(audio.running).toBe(false);
    expect(events.at(-1)).toEqual({ type: 'stopped', reason: 'timeout' });
    expect(await service({ busy: true }).svc.start({ mode: 'mic', micDeviceId: null })).toEqual({
      ok: false,
      reason: 'busy',
    });
    expect(await service({ key: false }).svc.start({ mode: 'mic', micDeviceId: null })).toEqual({
      ok: false,
      reason: 'no-key',
    });
    expect(await service().svc.start({ mode: 'loa' })).toEqual({ ok: false, reason: 'busy' });
  });

  it('FR-MEET-016: mở app → cuộc họp còn "Đang họp" chuyển Gián đoạn; Tạm dừng / Đã kết thúc giữ nguyên', () => {
    const mk = (status: 'active' | 'paused' | 'ended') =>
      repos.meetings.create({ name: status, sourceLang: 'ja-JP', targetLang: 'vi-VN', audioMode: 'mic', status }).id;
    const a = mk('active');
    const p = mk('paused');
    const e = mk('ended');
    expect(repos.meetings.markInterruptedOnStartup()).toBe(1);
    expect(repos.meetings.require(a).status).toBe('interrupted');
    expect(repos.meetings.require(p).status).toBe('paused');
    expect(repos.meetings.require(e).status).toBe('ended');
  });

  it('FR-SYS-007: kiểm tra lại key đã lưu; key lưu lúc chưa xác minh được thì đánh dấu đã xác minh', async () => {
    let result: 'valid' | 'unreachable' = 'unreachable';
    const setup = new SetupService({
      settings: repos.settings,
      storage: 'ok',
      keyChecker: { check: async () => ({ result }) },
      checkClaudeCode: async () => ({ state: 'ready', version: '2.1.333' }),
    });
    expect(await setup.recheckSavedKey()).toBe('missing');
    await setup.saveSonioxKey('key-1234');
    expect(setup.sonioxStatus().state).toBe('unverified');
    result = 'valid';
    expect(await setup.recheckSavedKey()).toBe('valid');
    expect(setup.sonioxStatus().state).toBe('valid');
  });
});
