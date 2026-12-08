import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseClock, type MemoView } from '@shared/memo';
import { FakeClaudeCodeRunner, toCliSchema, type ClaudeErrorCode } from '../../src/main/claude/claude-code-runner';
import {
  buildTranscript,
  formatDuration,
  memoContentSchema,
  parsePasted,
  renderMemo,
  type MemoContent,
} from '../../src/main/meeting/memo-format';
import { MemoService } from '../../src/main/meeting/memo-service';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

let dir: string;
let db: Database;
let repos: Repositories;
let meetingId: string;
let views: MemoView[];
let clipboard: string;
let order: string[];

const CONTENT: MemoContent = {
  summary: [{ text: 'Khách cần báo giá trước thứ Sáu.', source_times: ['00:02', '[00:03]', 'sai'] }],
  decisions: [{ text: 'Dùng gói tiêu chuẩn.', source_times: ['1:00:05'] }],
  action_items: [{ owner: '', task: 'Gửi báo giá.', due: ' ', source_times: ['00:02'] }],
  open_issues: [],
};

function service(respond: (prompt: string, call: number) => unknown | ClaudeErrorCode) {
  const runner = new FakeClaudeCodeRunner(respond);
  const memo = new MemoService({
    repos,
    runner,
    emit: (v) => views.push(v),
    durationMs: () => 65 * 60_000,
    beforeGenerate: async () => {
      order.push('verify');
      await Promise.resolve();
    },
    writeClipboard: (text) => {
      clipboard = text;
    },
  });
  return { memo, runner };
}

function addSegment(i: number, extra: Partial<{ important: boolean; edited: string; speaker: string | null }> = {}) {
  const s = repos.segments.insertFinal({
    meetingId,
    tStartMs: i * 1000,
    tEndMs: i * 1000 + 500,
    sourceChannel: 'mic',
    speakerLabel: extra.speaker === undefined ? 'mic:1' : extra.speaker,
    lang: 'ja-JP',
    text: `文${i}です。`,
    translation: `Câu dịch ${i}.`,
  });
  if (extra.important) repos.segments.setImportant(s.id, true);
  if (extra.edited) repos.segments.editTranslation(s.id, extra.edited);
  return s;
}

function endMeeting() {
  repos.meetings.setStatus(meetingId, 'ended');
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-memo-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db);
  meetingId = repos.meetings.create({
    name: 'Họp báo giá ABC',
    customer: 'Công ty ABC',
    participants: '',
    topic: 'Báo giá dự án',
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: 'mic',
    startedAt: new Date(2026, 11, 8, 14, 5).getTime(),
  }).id;
  views = [];
  clipboard = '';
  order = [];
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('AT-C12: memo tự động', () => {
  it('schema memo hợp lệ: JSON schema gửi Claude Code đủ 4 phần, mỗi ý có source_times', () => {
    const json = toCliSchema(memoContentSchema) as { required: string[]; properties: Record<string, unknown> };
    expect(json.required).toEqual(['summary', 'decisions', 'action_items', 'open_issues']);
    expect(JSON.stringify(json.properties['action_items'])).toContain('source_times');
    expect(memoContentSchema.safeParse({ summary: [] }).success).toBe(false);
  });

  it('FR-MEMO-001, 002, 003, 004, 005, 007: kết thúc họp → kiểm tra bù xong mới tạo memo tiếng Việt đủ phần', async () => {
    addSegment(2);
    endMeeting();
    const { memo, runner } = service(() => {
      order.push('claude');
      return CONTENT;
    });
    await memo.onMeetingEnded(meetingId);
    expect(order).toEqual(['verify', 'claude']);
    const view = memo.get(meetingId);
    expect(view?.status).toBe('ready');
    const md = view?.markdown ?? '';
    expect(md).toContain('# Họp báo giá ABC');
    expect(md).toContain('- **Ngày giờ:** 08/12/2026 14:05');
    expect(md).toContain('- **Thời lượng:** 1 giờ 5 phút');
    expect(md).toContain('- **Khách hàng:** Công ty ABC');
    expect(md).toContain('- **Người tham gia:** Chưa nhập');
    expect(md).toContain('- **Chủ đề:** Báo giá dự án');
    expect(md).toContain('## Tóm tắt nội dung chính\n\n- Khách cần báo giá trước thứ Sáu. [00:02] [00:03]');
    expect(md).toContain('- Dùng gói tiêu chuẩn. [1:00:05]');
    expect(md).toContain('- **Người phụ trách:** chưa rõ; **Việc:** Gửi báo giá.; **Hạn:** chưa rõ [00:02]');
    expect(md).toContain('## Vấn đề còn mở\n\nKhông có');
    expect(runner.calls[0]?.system).toContain('tiếng Việt');
    expect(views.map((v) => v.status)).toEqual(['generating', 'ready']);
  });

  it('FR-MEMO-006, 008: bản ghi gửi Claude có [QUAN TRỌNG], nội dung đã sửa tay, ghi chú và tên người nói', () => {
    addSegment(1, { important: true });
    addSegment(2, { edited: 'Bản dịch đã sửa tay.' });
    addSegment(3, { speaker: null });
    repos.speakers.rename(meetingId, 'mic:1', 'Anh Tanaka');
    repos.notes.add(meetingId, 4000, 'Nhớ gửi\nbáo giá');
    const m = repos.meetings.require(meetingId);
    const text = buildTranscript({
      meeting: m,
      segments: repos.segments.listByMeeting(meetingId),
      speakers: repos.speakers.list(meetingId),
      notes: repos.notes.list(meetingId),
    });
    expect(text).toContain('[00:01] [QUAN TRỌNG] Anh Tanaka: 文1です。 => Câu dịch 1.');
    expect(text).toContain('[00:02] Anh Tanaka: 文2です。 => Bản dịch đã sửa tay.');
    expect(text).toContain('[00:03] Không xác định: 文3です。');
    expect(text).toContain('## Ghi chú của người dùng\n[00:04] Nhớ gửi báo giá');
  });

  it('FR-MEMO-010: đã có memo thì tạo lại phải xác nhận (force); tạo lại thay cả phần đã sửa tay', async () => {
    endMeeting();
    let n = 0;
    const { memo } = service(() => {
      n++;
      return { ...CONTENT, summary: [{ text: `Lần ${n}.`, source_times: [] }] };
    });
    await memo.onMeetingEnded(meetingId);
    memo.save(meetingId, '# Memo sửa tay');
    expect(memo.get(meetingId)).toMatchObject({ edited: true, markdown: '# Memo sửa tay' });
    expect(memo.generate(meetingId, { force: false })).toEqual({ ok: false, reason: 'needs-confirm' });
    expect(memo.generate(meetingId, { force: true })).toMatchObject({ ok: true, memo: { status: 'generating' } });
    await memo.idle(meetingId);
    expect(memo.get(meetingId)).toMatchObject({ edited: false, status: 'ready' });
    expect(memo.get(meetingId)?.markdown).toContain('- Lần 2.');
  });

  it('FR-MEMO-001: kết thúc lại / mở lại không tạo lại memo đã có', async () => {
    endMeeting();
    const { memo, runner } = service(() => CONTENT);
    await memo.onMeetingEnded(meetingId);
    await memo.onMeetingEnded(meetingId);
    expect(runner.calls).toHaveLength(1);
  });

  it('FR-MEMO-011: lỗi thì báo, giữ memo cũ; thử lại được', async () => {
    endMeeting();
    let fail = false;
    const { memo } = service(() => (fail ? 'quota' : CONTENT));
    await memo.onMeetingEnded(meetingId);
    const old = memo.get(meetingId)?.markdown;
    fail = true;
    memo.generate(meetingId, { force: true });
    await memo.idle(meetingId);
    expect(memo.get(meetingId)).toMatchObject({ status: 'failed', error: 'quota', markdown: old });
    fail = false;
    memo.generate(meetingId, { force: true });
    await memo.idle(meetingId);
    expect(memo.get(meetingId)).toMatchObject({ status: 'ready', error: null });
  });

  it('ADR-004: sai định dạng gửi lại 1 lần', async () => {
    endMeeting();
    const { memo, runner } = service((_p, call) => (call === 1 ? { bad: true } : CONTENT));
    await memo.onMeetingEnded(meetingId);
    expect(runner.calls).toHaveLength(2);
    expect(memo.get(meetingId)?.status).toBe('ready');
  });

  it('FR-MEMO-012: cuộc họp chưa kết thúc thì không tạo; đã kết thúc chưa có memo thì tạo không cần xác nhận', async () => {
    const { memo } = service(() => CONTENT);
    expect(memo.generate(meetingId, { force: false })).toEqual({ ok: false, reason: 'not-ended' });
    endMeeting();
    expect(memo.get(meetingId)?.status).toBe('none');
    expect(memo.generate(meetingId, { force: false })).toMatchObject({ ok: true });
    await memo.idle(meetingId);
    expect(memo.get(meetingId)?.status).toBe('ready');
  });

  it('FR-MEMO-013: không có Claude Code → sao chép prompt + bản ghi; dán JSON hoặc văn bản thành memo', async () => {
    addSegment(5);
    endMeeting();
    const { memo } = service(() => 'not-installed');
    await memo.onMeetingEnded(meetingId);
    expect(memo.get(meetingId)).toMatchObject({ status: 'failed', error: 'not-installed', markdown: null });
    expect(memo.copyPrompt(meetingId)).toBe(true);
    expect(clipboard).toContain('Bạn là thư ký cuộc họp');
    expect(clipboard).toContain('[00:05] Người nói 1: 文5です。 => Câu dịch 5.');

    expect(memo.paste(meetingId, '   ')).toEqual({ ok: false, reason: 'empty' });
    const fromJson = memo.paste(meetingId, '```json\n' + JSON.stringify(CONTENT) + '\n```');
    expect(fromJson).toMatchObject({ ok: true, memo: { status: 'ready', error: null } });
    expect(memo.get(meetingId)?.markdown).toContain('## Quyết định / điểm thống nhất\n\n- Dùng gói tiêu chuẩn.');

    memo.paste(meetingId, '## Tóm tắt\n- Ý chính');
    const md = memo.get(meetingId)?.markdown ?? '';
    expect(md.startsWith('# Họp báo giá ABC')).toBe(true);
    expect(md).toContain('## Tóm tắt\n- Ý chính');
  });

  it('FR-MEMO-009: chỉ lưu khi đã có memo; dữ liệu sai bị từ chối', async () => {
    endMeeting();
    const { memo } = service(() => CONTENT);
    expect(memo.save(meetingId, 'x')).toBeNull();
    await memo.onMeetingEnded(meetingId);
    expect(memo.save(meetingId, 42)).toBeNull();
    expect(memo.save('khong-co', 'x')).toBeNull();
    expect(memo.save(meetingId, 'Đã sửa')?.markdown).toBe('Đã sửa');
  });
});

describe('memo-format', () => {
  it('parseClock / formatDuration', () => {
    expect(parseClock('01:05')).toBe(65_000);
    expect(parseClock('1:00:05')).toBe(3_605_000);
    expect(parseClock('00:61')).toBeNull();
    expect(parseClock('abc')).toBeNull();
    expect(formatDuration(20_000)).toBe('Dưới 1 phút');
    expect(formatDuration(45 * 60_000)).toBe('45 phút');
    expect(formatDuration(120 * 60_000)).toBe('2 giờ');
  });

  it('FR-MEMO-005: phần trống ghi "Không có"', () => {
    const md = renderMemo('# H', { summary: [], decisions: [], action_items: [], open_issues: [] });
    expect(md.match(/Không có/g)).toHaveLength(4);
  });

  it('parsePasted: JSON sai schema thì coi là văn bản', () => {
    expect(parsePasted('{"a":1}')).toEqual({ markdown: '{"a":1}' });
    expect(parsePasted(JSON.stringify(CONTENT))).toEqual({ content: CONTENT });
  });
});
