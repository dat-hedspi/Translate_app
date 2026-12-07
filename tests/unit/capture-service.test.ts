import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AudioCaptureService, type CaptureDeps } from '../../src/main/audio/capture-service';
import { FakeAudioSource } from '../../src/main/audio/fake-source';
import type { PermissionIssue } from '../../src/shared/ipc-contract';

function setup(opts: { platform?: NodeJS.Platform; issues?: PermissionIssue[] } = {}) {
  const written: { path: string; bytes: number }[] = [];
  const levels: { kind: string; level: number }[] = [];
  const lost: string[] = [];
  const system = new FakeAudioSource('system');
  const deps: CaptureDeps = {
    platform: opts.platform ?? 'linux',
    checkPermissions: async () => opts.issues ?? [],
    createLinuxSystemSource: () => system,
    writeFile: async (path, data) => {
      written.push({ path, bytes: data.byteLength });
    },
    recordingsDir: '/tmp/rec',
    now: () => new Date('2026-12-07T10:00:00Z'),
  };
  const service = new AudioCaptureService(deps);
  service.on('level', (e) => levels.push(e));
  service.on('device-lost', (e) => lost.push(e.kind));
  return { service, system, written, levels, lost };
}

describe('AudioCaptureService', () => {
  it('FR-AUD-007: thiếu quyền thì không bắt đầu thu', async () => {
    const { service } = setup({ issues: [{ source: 'mic', reason: 'mic-denied' }] });
    const res = await service.start({ mode: 'mic' });
    expect(res).toEqual({ ok: false, issues: [{ source: 'mic', reason: 'mic-denied' }] });
    expect(service.isRunning()).toBe(false);
  });

  it('FR-AUD-003: chế độ cả hai trên Linux: micro do renderer thu, âm thanh hệ thống do main thu', async () => {
    const { service, system } = setup();
    const res = await service.start({ mode: 'both' });
    expect(res).toEqual({ ok: true, rendererCaptures: ['mic'] });
    expect(system.started).toBe(true);
  });

  it('Windows/macOS: cả hai nguồn đều do renderer thu', async () => {
    const { service, system } = setup({ platform: 'win32' });
    const res = await service.start({ mode: 'both' });
    expect(res).toEqual({ ok: true, rendererCaptures: ['mic', 'system'] });
    expect(system.started).toBe(false);
  });

  it('FR-AUD-004: mỗi khung sinh một sự kiện mức âm theo đúng nguồn', async () => {
    const { service, system, levels } = setup();
    await service.start({ mode: 'both' });
    service.pushRendererFrame('mic', new Int16Array(1600).fill(10000));
    system.emitFrame(new Int16Array(1600));
    expect(levels).toEqual([
      { kind: 'mic', level: expect.any(Number) },
      { kind: 'system', level: 0 },
    ]);
    expect(levels[0]?.level).toBeGreaterThan(0.5);
  });

  it('bỏ qua khung của nguồn không được bật', async () => {
    const { service, levels } = setup();
    await service.start({ mode: 'system' });
    service.pushRendererFrame('mic', new Int16Array(1600));
    expect(levels).toEqual([]);
  });

  it('AT-C01: ghi thử tách hai file WAV riêng cho hai luồng', async () => {
    const { service, system, written } = setup();
    await service.start({ mode: 'both' });
    const rec = service.record(0.2); // 0.2 s = 2 khung
    for (let i = 0; i < 3; i++) {
      service.pushRendererFrame('mic', new Int16Array(1600));
      system.emitFrame(new Int16Array(1600));
    }
    const files = await rec;
    expect(files.map((f) => f.kind).sort()).toEqual(['mic', 'system']);
    expect(written).toHaveLength(2);
    for (const w of written) expect(w.bytes).toBe(44 + 3200 * 2);
    expect(written.map((w) => w.path).sort()).toEqual([
      join('/tmp/rec', '2026-12-07T10-00-00-mic.wav'),
      join('/tmp/rec', '2026-12-07T10-00-00-system.wav'),
    ]);
  });

  it('dừng giữa chừng thì vẫn lưu phần đã ghi', async () => {
    const { service, written } = setup();
    await service.start({ mode: 'mic' });
    const rec = service.record(10);
    service.pushRendererFrame('mic', new Int16Array(1600));
    await service.stop();
    const files = await rec;
    expect(files).toHaveLength(1);
    expect(written[0]?.bytes).toBe(44 + 3200);
  });

  it('báo mất thiết bị khi nguồn main bị ngắt', async () => {
    const { service, system, lost } = setup();
    await service.start({ mode: 'system' });
    system.emitDeviceLost();
    expect(lost).toEqual(['system']);
  });
});
