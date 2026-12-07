/**
 * Ghép các đoạn ghi âm ngắn thành một "cuộc hội thoại" mẫu có thời gian chuẩn, để đo STT (C02, TBD-02).
 *
 * Cách dùng:
 *   npx tsx scripts/make-stt-sample.ts <manifest.json> <đầu ra không đuôi>
 *
 * manifest.json:
 *   { "languages": ["ja-JP", "vi-VN"], "gapSeconds": 0.8,
 *     "clips": [ { "file": "a1.wav", "speaker": "A", "lang": "ja-JP", "text": "..." }, ... ] }
 * Đường dẫn `file` tính từ thư mục chứa manifest. Ra `<đầu ra>.wav` (16 kHz mono) và `<đầu ra>.json`.
 * Âm thanh mẫu không commit lên git (CLAUDE.md): để trong tests/fixtures/stt/ (đã gitignore).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';
import { TARGET_SAMPLE_RATE } from '../src/shared/audio/types';
import { readWav16kMono, writeWav16k } from './lib/wav-io';

const lang = z.enum(['vi-VN', 'en-US', 'ja-JP']);
const manifestSchema = z.object({
  languages: z.array(lang).min(1),
  gapSeconds: z.number().nonnegative().default(0.8),
  clips: z.array(z.object({ file: z.string(), speaker: z.string(), lang, text: z.string().min(1) })).min(1),
});

const [manifestPath, outBase] = process.argv.slice(2);
if (!manifestPath || !outBase) {
  process.stderr.write('Cách dùng: npx tsx scripts/make-stt-sample.ts <manifest.json> <đầu ra không đuôi>\n');
  process.exit(2);
}

const manifest = manifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
const baseDir = dirname(resolve(manifestPath));
const gap = new Int16Array(Math.round(manifest.gapSeconds * TARGET_SAMPLE_RATE));
const parts: Int16Array[] = [gap];
let cursor = gap.length;
const utterances = manifest.clips.map((clip) => {
  const samples = readWav16kMono(resolve(baseDir, clip.file));
  const start = cursor / TARGET_SAMPLE_RATE;
  parts.push(samples, gap);
  cursor += samples.length + gap.length;
  return {
    speaker: clip.speaker,
    lang: clip.lang,
    start,
    end: start + samples.length / TARGET_SAMPLE_RATE,
    text: clip.text,
  };
});

const all = new Int16Array(cursor);
let o = 0;
for (const p of parts) {
  all.set(p, o);
  o += p.length;
}
writeWav16k(`${outBase}.wav`, all);
writeFileSync(`${outBase}.json`, JSON.stringify({ languages: manifest.languages, utterances }, null, 2));
process.stdout.write(
  `Đã tạo ${outBase}.wav (${(cursor / TARGET_SAMPLE_RATE).toFixed(1)} giây, ${utterances.length} câu)\n`,
);
