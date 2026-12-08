/**
 * Chạy thử thật một lần ClaudeCodeRunner (C19) với một câu dịch mẫu, không có dữ liệu họp.
 * Dùng hạn mức gói Claude của người dùng: chỉ chạy tay, không nằm trong test tự động.
 *   npx tsx scripts/smoke-claude-runner.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCliRunner } from '../src/main/claude/claude-code-runner';
import { verifyResultSchema } from '../src/main/meeting/verify-schema';

const system = readFileSync(join(__dirname, '../src/main/prompts/verify.md'), 'utf8');
const prompt = JSON.stringify({
  meeting: { topic: 'Câu mẫu', source_lang: 'ja-JP', target_lang: 'vi-VN' },
  glossary: [{ src: '見積', target: 'báo giá' }],
  context: [],
  items: [
    { id: 1, src: 'お世話になっております。', translation: 'Cảm ơn anh đã luôn giúp đỡ.' },
    { id: 2, src: '見積を来週送ります。', translation: 'Tôi sẽ gửi ước tính vào tuần sau.' },
  ],
});
const started = Date.now();
void createCliRunner()
  .run({ system, prompt, schema: verifyResultSchema, timeoutMs: 120_000 })
  .then((r) => process.stdout.write(`${JSON.stringify({ ms: Date.now() - started, ...r }, null, 2)}\n`));
