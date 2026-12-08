import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CreateMeetingInput } from '@shared/meeting';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';
import { MeetingSetupService } from '../../src/main/meeting/meeting-setup';

let dir: string;
let db: Database;
let repos: Repositories;
let ready: boolean;
let service: MeetingSetupService;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-meet-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
  ready = true;
  service = new MeetingSetupService({ repos, canStartMeeting: () => ready });
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const input = (over: Partial<CreateMeetingInput> = {}): CreateMeetingInput => ({
  name: 'Họp báo giá',
  customer: '',
  participants: '',
  topic: '',
  sourceLang: 'ja-JP',
  targetLang: 'vi-VN',
  audioMode: 'mic',
  micDeviceId: 'mic-1',
  glossaryIds: [],
  ...over,
});

describe('AT-C06: tạo cuộc họp', () => {
  it('FR-MEET-006: lần đầu mặc định Nhật → Việt, micro', () => {
    expect(service.getDefaults()).toEqual({
      sourceLang: 'ja-JP',
      targetLang: 'vi-VN',
      audioMode: 'mic',
      micDeviceId: null,
      glossaryIds: [],
    });
  });

  it('FR-MEET-001..005, 008: tạo cuộc họp ở trạng thái Đang họp, lưu thông tin thêm', () => {
    const r = service.create(input({ customer: ' Minato Seiki ', topic: 'Báo giá' }), 1000);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.meeting).toMatchObject({ name: 'Họp báo giá', status: 'active', startedAt: 1000 });
    const saved = repos.meetings.require(r.meeting.id);
    expect(saved).toMatchObject({
      customer: 'Minato Seiki',
      participants: null,
      topic: 'Báo giá',
      micDeviceId: 'mic-1',
    });
  });

  it('FR-MEET-004: nguồn trùng đích thì không tạo', () => {
    expect(service.create(input({ sourceLang: 'vi-VN', targetLang: 'vi-VN' }))).toEqual({
      ok: false,
      reason: 'same-language',
    });
    expect(repos.meetings.list()).toEqual([]);
  });

  it('FR-MEET-001: tên trống (chỉ khoảng trắng) thì không tạo', () => {
    expect(service.create(input({ name: '   ' }))).toEqual({ ok: false, reason: 'empty-name' });
  });

  it('dữ liệu sai kiểu từ renderer bị từ chối', () => {
    for (const bad of [null, {}, { ...input(), sourceLang: 'fr-FR' }, { ...input(), audioMode: 'video' }]) {
      expect(service.create(bad)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('FR-MEET-017: đang có cuộc họp chưa kết thúc thì không tạo được cuộc họp khác', () => {
    const first = service.create(input());
    expect(first.ok).toBe(true);
    expect(service.create(input({ name: 'Họp 2' }))).toEqual({ ok: false, reason: 'meeting-in-progress' });
    expect(service.getSetupInfo().unfinished?.name).toBe('Họp báo giá');
    if (first.ok) service.end(first.meeting.id);
    expect(service.create(input({ name: 'Họp 2' })).ok).toBe(true);
  });

  it('FR-CFG-005: chưa sẵn sàng (thiếu key) thì không tạo', () => {
    ready = false;
    expect(service.create(input())).toEqual({ ok: false, reason: 'not-ready' });
  });

  it('FR-MEET-006: điền sẵn lựa chọn lần trước (ngôn ngữ, nguồn âm, thiết bị, từ điển)', () => {
    const g = repos.glossaries.create('Kỹ thuật');
    const r = service.create(
      input({ sourceLang: 'en-US', targetLang: 'vi-VN', audioMode: 'both', micDeviceId: 'usb', glossaryIds: [g.id] }),
    );
    if (r.ok) service.end(r.meeting.id);
    expect(service.getDefaults()).toEqual({
      sourceLang: 'en-US',
      targetLang: 'vi-VN',
      audioMode: 'both',
      micDeviceId: 'usb',
      glossaryIds: [g.id],
    });
    // Bộ từ điển đã xóa thì không điền lại.
    repos.glossaries.delete(g.id);
    expect(service.getDefaults().glossaryIds).toEqual([]);
  });

  it('nguồn âm "âm thanh hệ thống" thì không gắn thiết bị micro vào cuộc họp', () => {
    const r = service.create(input({ audioMode: 'system', micDeviceId: 'mic-1' }));
    if (!r.ok) throw new Error('không tạo được');
    expect(repos.meetings.require(r.meeting.id).micDeviceId).toBeNull();
  });

  it('FR-GLO-006: lưu các bộ từ điển theo thứ tự chọn, bỏ id trùng và id không tồn tại', () => {
    const a = repos.glossaries.create('A');
    const b = repos.glossaries.create('B');
    const r = service.create(input({ glossaryIds: [b.id, a.id, b.id, 999] }));
    if (!r.ok) throw new Error('không tạo được');
    expect(repos.glossaries.listMeetingGlossaryIds(r.meeting.id)).toEqual([b.id, a.id]);
  });

  it('FR-GLO-007: cùng thuật ngữ khác cách dịch thì báo, bộ chọn trước được dùng', () => {
    const a = repos.glossaries.create('Bộ A');
    const b = repos.glossaries.create('Bộ B');
    repos.glossaries.addTerm(a.id, { src: '見積書', srcLang: 'ja-JP', vi: 'bảng báo giá' });
    repos.glossaries.addTerm(b.id, { src: '見積書', srcLang: 'ja-JP', vi: 'báo giá' });
    repos.glossaries.addTerm(a.id, { src: 'API', srcLang: 'en-US', vi: 'API' });
    repos.glossaries.addTerm(b.id, { src: 'api', srcLang: 'en-US', vi: 'API' });
    expect(service.findConflicts([b.id, a.id])).toEqual([{ src: '見積書', kept: 'Bộ B', ignored: 'Bộ A' }]);
    expect(service.findConflicts([a.id])).toEqual([]);
    expect(service.findConflicts('x')).toEqual([]);
  });

  it('danh sách bộ từ điển kèm số thuật ngữ', () => {
    const a = repos.glossaries.create('Bộ A');
    repos.glossaries.addTerm(a.id, { src: 'deadline', srcLang: 'en-US', vi: 'hạn chót' });
    expect(service.getSetupInfo().glossaries).toEqual([{ id: a.id, name: 'Bộ A', termCount: 1 }]);
  });

  it('CSDL lỗi thì vẫn trả mặc định, không tạo được cuộc họp', () => {
    const s = new MeetingSetupService({ repos: null, canStartMeeting: () => true });
    expect(s.getSetupInfo()).toMatchObject({ glossaries: [], unfinished: null });
    expect(s.create(input())).toEqual({ ok: false, reason: 'not-ready' });
  });
});
