import { mkdtempSync, rmSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildDocx, memoBody } from '../../src/main/export/docx-builder';
import { defaultFileName, ExportService, safeFileName } from '../../src/main/export/export-service';
import { createRepositories, type Repositories } from '../../src/main/storage';
import { openEncryptedDatabase, type Database } from '../../src/main/storage/database';

let dir: string;
let db: Database;
let repos: Repositories;
let meetingId: string;
let memoMarkdown: string | null;
let written: { path: string; data: Buffer }[];
let chosen: string | null;
let failWrite: boolean;

const MEMO = `# Họp báo giá\n\n- **Ngày giờ:** 08/12/2026 09:00\n\n## Tóm tắt nội dung chính\n\n- Khách cần **báo giá** trước thứ Sáu. [00:02]\n\n## Vấn đề còn mở\n\nKhông có`;

function svc() {
  return new ExportService({
    repos,
    memo: { get: () => (memoMarkdown === null ? null : ({ markdown: memoMarkdown } as never)) },
    durationMs: () => 65 * 60_000,
    chooseFile: async (name) => (chosen === null ? null : join(chosen, name)),
    writeFile: async (path, data) => {
      if (failWrite) throw new Error('EACCES');
      written.push({ path, data });
    },
  });
}

/** Đọc lại file .docx: XML thân tài liệu và kiểu mặc định. */
function readDocx(data: Buffer) {
  const files = unzipSync(new Uint8Array(data));
  const doc = strFromU8(files['word/document.xml'] ?? new Uint8Array());
  const styles = strFromU8(files['word/styles.xml'] ?? new Uint8Array());
  const text = [...doc.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('');
  return { doc, styles, text, rows: (doc.match(/<w:tr[ >]/g) ?? []).length };
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ta-export-'));
  db = openEncryptedDatabase(join(dir, 'app.db'), randomBytes(32));
  repos = createRepositories(db, () => new Date(2026, 11, 8, 9, 0).getTime());
  meetingId = repos.meetings.create({
    name: 'Họp báo giá: Đông Á / 東京',
    customer: 'Công ty Đông Á',
    sourceLang: 'ja-JP',
    targetLang: 'vi-VN',
    audioMode: 'mic',
    status: 'ended',
    startedAt: new Date(2026, 11, 8, 9, 0).getTime(),
  }).id;
  const add = (i: number, text: string, translation: string | null, lang = 'ja-JP') =>
    repos.segments.insertFinal({
      meetingId,
      tStartMs: i * 1000,
      tEndMs: i * 1000 + 500,
      sourceChannel: 'mic',
      speakerLabel: 'mic:1',
      lang,
      text,
      translation,
      translationState: translation === null ? 'failed' : 'done',
    });
  add(1, '見積は来週送ります。', 'Tôi sẽ gửi báo giá vào tuần sau.');
  const important = add(2, '予算は前回と同じです。', 'Ngân sách như lần trước.');
  repos.segments.setImportant(important.id, true);
  const edited = add(3, 'テスト環境', 'Môi trường kiểm thử');
  repos.segments.editTranslation(edited.id, 'Môi trường test (đã sửa tay)');
  add(4, 'ありがとうございます。', null);
  repos.notes.add(meetingId, 2500, 'Hỏi lại hạn báo giá');
  repos.speakers.rename(meetingId, 'mic:1', 'Anh Tanaka');
  memoMarkdown = MEMO;
  written = [];
  chosen = dir;
  failWrite = false;
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('AT-C14: xuất Word', () => {
  it('FR-EXP-003, 004, NFR-L10N-001: file mở được, đủ số câu + ghi chú, đúng chữ Việt / Nhật, font Latin + Đông Á', async () => {
    const r = await svc().exportDocx(meetingId, { memo: true, transcript: true });
    expect(r).toEqual({ ok: true, fileName: 'Họp báo giá Đông Á 東京 2026-12-08.docx' });
    const { doc, styles, text, rows } = readDocx(written[0]?.data ?? Buffer.alloc(0));
    expect(rows).toBe(1 + 4 + 1); // tiêu đề + 4 câu + 1 ghi chú
    for (const s of [
      'Ngày giờ: ',
      '08/12/2026 09:00',
      'Thời lượng: ',
      '1 giờ 5 phút',
      'Công ty Đông Á',
      'Tiếng Nhật → Tiếng Việt',
    ]) {
      expect(text).toContain(s);
    }
    expect(text).toContain('見積は来週送ります。');
    expect(text).toContain('Tôi sẽ gửi báo giá vào tuần sau.');
    expect(text).toContain('Anh Tanaka · Quan trọng'); // câu quan trọng
    expect(text).toContain('Môi trường test (đã sửa tay) (đã sửa)'); // dùng bản sửa tay, ghi chú đã sửa
    expect(text).toContain('(chưa dịch)');
    expect(text).toContain('Ghi chú: Hỏi lại hạn báo giá');
    // ghi chú (2,5 giây) nằm giữa câu 2 và câu 3
    expect(text.indexOf('Hỏi lại hạn báo giá')).toBeGreaterThan(text.indexOf('予算は前回と同じです。'));
    expect(text.indexOf('Hỏi lại hạn báo giá')).toBeLessThan(text.indexOf('テスト環境'));
    // memo: bỏ phần đầu memo (đã có ở đầu file), giữ các mục
    expect(text).toContain('Tóm tắt nội dung chính');
    expect(text).toContain('Khách cần báo giá trước thứ Sáu. [00:02]');
    expect(text.match(/08\/12\/2026 09:00/g)).toHaveLength(1);
    expect(doc).toContain('w:fill="FFF4CC"'); // nền câu quan trọng
    expect(doc).toContain('w:eastAsia="ja-JP"');
    expect(styles).toContain('w:eastAsia="Yu Gothic"');
    expect(styles).toContain('w:ascii="Arial"');
  });

  it('FR-EXP-001: chỉ bản ghi hoặc chỉ memo; không chọn gì thì báo', async () => {
    await svc().exportDocx(meetingId, { memo: false, transcript: true });
    expect(readDocx(written[0]?.data ?? Buffer.alloc(0)).text).not.toContain('Tóm tắt nội dung chính');
    await svc().exportDocx(meetingId, { memo: true, transcript: false });
    const only = readDocx(written[1]?.data ?? Buffer.alloc(0));
    expect(only.rows).toBe(0);
    expect(only.text).toContain('Tóm tắt nội dung chính');
    expect(await svc().exportDocx(meetingId, { memo: false, transcript: false })).toEqual({
      ok: false,
      reason: 'nothing',
    });
  });

  it('FR-EXP-005, 006, 007: chưa có memo; lỗi ghi file; hủy chọn nơi lưu; cuộc họp chưa kết thúc', async () => {
    memoMarkdown = null;
    expect(await svc().exportDocx(meetingId, { memo: true, transcript: true })).toEqual({
      ok: false,
      reason: 'no-memo',
    });
    memoMarkdown = MEMO;
    failWrite = true;
    expect(await svc().exportDocx(meetingId, { memo: true, transcript: true })).toEqual({
      ok: false,
      reason: 'write-failed',
    });
    failWrite = false;
    chosen = null;
    expect(await svc().exportDocx(meetingId, { memo: true, transcript: true })).toEqual({
      ok: false,
      reason: 'canceled',
    });
    for (const status of ['active', 'paused', 'interrupted'] as const) {
      repos.meetings.setStatus(meetingId, status);
      expect(await svc().exportDocx(meetingId, { memo: false, transcript: true })).toEqual({
        ok: false,
        reason: 'not-ended',
      });
    }
    expect(await svc().exportDocx('khong-co', { memo: false, transcript: true })).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(written).toHaveLength(0);
  });

  it('tên file an toàn trên mọi hệ điều hành; memo tự viết không có mục thì giữ nguyên', async () => {
    expect(safeFileName('a/b\\c:d*e?"f<g>h|i. ')).toBe('a b c d e f g h i');
    expect(safeFileName('???')).toBe('cuoc-hop');
    expect(defaultFileName('Họp', new Date(2026, 0, 5).getTime())).toBe('Họp 2026-01-05.docx');
    expect(memoBody('Ghi chép tự do')).toBe('Ghi chép tự do');
    const empty = await buildDocx({
      meeting: repos.meetings.require(meetingId),
      durationMs: 0,
      segments: [],
      speakers: [],
      notes: [],
      memoMarkdown: null,
      transcript: true,
    });
    expect(readDocx(empty).text).toContain('Cuộc họp chưa có câu nào.');
  });
});
