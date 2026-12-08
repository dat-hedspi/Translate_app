/** Dạng JSON Claude Code phải trả khi kiểm tra bản dịch (C19, kiểm bằng zod). */
import { z } from 'zod';

export const verifyResultSchema = z.object({
  results: z.array(
    z.object({
      id: z.number().int(),
      status: z.enum(['ok', 'fixed']),
      translation: z.string(),
    }),
  ),
});
export type VerifyResult = z.infer<typeof verifyResultSchema>;
