import { readFileSync } from 'node:fs';
import { z } from 'zod';
import type { RefUtterance } from './stt-metrics';

/** File chuẩn đi kèm mỗi WAV mẫu: `<tên>.json` cạnh `<tên>.wav`. */
const referenceSchema = z.object({
  /** Ngôn ngữ ứng viên đưa cho STT (thường là cặp nguồn – đích của cuộc họp). */
  languages: z.array(z.enum(['vi-VN', 'en-US', 'ja-JP'])).min(1),
  utterances: z
    .array(
      z.object({
        speaker: z.string().min(1),
        lang: z.enum(['vi-VN', 'en-US', 'ja-JP']),
        start: z.number().nonnegative(),
        end: z.number().nonnegative(),
        text: z.string().min(1),
      }),
    )
    .min(1),
});

export type Reference = z.infer<typeof referenceSchema> & { utterances: RefUtterance[] };

export function readReference(path: string): Reference {
  return referenceSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
}
