/**
 * AT-C12: chạy thật một lần tạo memo bằng Claude Code với bản ghi mẫu dài 1 giờ (câu tự sinh, không phải dữ liệu họp thật).
 * Dùng hạn mức gói Claude của người dùng: chỉ chạy tay, không nằm trong test tự động.
 *   npx tsx --tsconfig tsconfig.node.json scripts/smoke-memo.ts [số phút, mặc định 60]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCliRunner } from '../src/main/claude/claude-code-runner';
import { buildTranscript, memoContentSchema, renderHeader, renderMemo } from '../src/main/meeting/memo-format';
import type { Meeting, Segment } from '../src/main/storage/types';

const minutes = Number(process.argv[2] ?? 60);
const PAIRS: [string, string][] = [
  ['お世話になっております。', 'Cảm ơn anh đã luôn giúp đỡ.'],
  ['今回のシステム更新の範囲を確認させてください。', 'Cho tôi xác nhận phạm vi nâng cấp hệ thống lần này.'],
  ['見積は来週の金曜日までに送ってください。', 'Vui lòng gửi báo giá trước thứ Sáu tuần sau.'],
  ['テスト環境は三月に準備できます。', 'Môi trường kiểm thử có thể chuẩn bị vào tháng Ba.'],
  ['データ移行の方法はまだ決まっていません。', 'Cách chuyển đổi dữ liệu vẫn chưa được quyết định.'],
  ['ログイン画面は既存のデザインを使います。', 'Màn hình đăng nhập dùng thiết kế hiện có.'],
  ['予算は前回と同じ程度でお願いします。', 'Ngân sách xin giữ ở mức như lần trước.'],
  ['田中さんが仕様書を更新します。', 'Anh Tanaka sẽ cập nhật bản đặc tả.'],
];
const now = Date.now();
const meeting: Meeting = {
  id: 'smoke',
  name: 'Họp mẫu nâng cấp hệ thống',
  customer: 'Khách hàng mẫu',
  participants: 'Tanaka, Dat',
  topic: 'Phạm vi và báo giá',
  sourceLang: 'ja-JP',
  targetLang: 'vi-VN',
  audioMode: 'both',
  micDeviceId: null,
  status: 'ended',
  createdAt: now,
  startedAt: now,
  endedAt: now,
  updatedAt: now,
};
const count = Math.round((minutes * 60) / 6); // khoảng 1 câu / 6 giây
const segments: Segment[] = Array.from({ length: count }, (_, i) => {
  const [text, translation] = PAIRS[i % PAIRS.length] ?? ['', ''];
  return {
    id: i + 1,
    meetingId: 'smoke',
    tStartMs: i * 6000,
    tEndMs: i * 6000 + 4000,
    sourceChannel: i % 2 ? 'system' : 'mic',
    speakerLabel: i % 2 ? 'system:1' : 'mic:1',
    lang: 'ja-JP',
    text,
    textEdited: null,
    confidence: 0.95,
    lowConfidence: false,
    translationState: 'done',
    translationMt: translation,
    translation,
    translationEdited: null,
    verifyStatus: 'checked',
    important: i === 2,
    createdAt: now,
    updatedAt: now,
  };
});
const prompt = buildTranscript({
  meeting,
  segments,
  speakers: [
    { meetingId: 'smoke', label: 'mic:1', displayName: 'Dat' },
    { meetingId: 'smoke', label: 'system:1', displayName: 'Tanaka' },
  ],
  notes: [{ id: 1, meetingId: 'smoke', tMs: 30_000, text: 'Nhớ hỏi hạn báo giá', createdAt: now, updatedAt: now }],
});
const system = readFileSync(join(__dirname, '../src/main/prompts/memo.md'), 'utf8');
const started = Date.now();
void createCliRunner()
  .run({ system, prompt, schema: memoContentSchema, timeoutMs: 300_000 })
  .then((r) => {
    const ms = Date.now() - started;
    process.stdout.write(`${JSON.stringify({ ms, segments: count, promptChars: prompt.length, ok: r.ok })}\n`);
    process.stdout.write(r.ok ? `${renderMemo(renderHeader(meeting, minutes * 60_000), r.data)}\n` : `${r.code}\n`);
  });
