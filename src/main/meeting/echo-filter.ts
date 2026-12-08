/**
 * C09 (ADR-002): khi thu cả micro và âm thanh hệ thống, micro có thể thu lại tiếng loa và sinh câu trùng.
 * Hai câu khác nguồn, bắt đầu cách nhau ≤ 2 giây và gần giống nhau thì coi là trùng; giữ câu của âm thanh hệ thống.
 */
export const ECHO_WINDOW_MS = 2000;
const MIN_SIMILARITY = 0.75;

/** Bỏ dấu câu, khoảng trắng, chữ hoa; giữ chữ Nhật / Việt. */
export function normalizeForEcho(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '');
}

function bigrams(s: string): Map<string, number> {
  const out = new Map<string, number>();
  const chars = [...s];
  for (let i = 0; i < chars.length - 1; i++) {
    const g = `${chars[i] ?? ''}${chars[i + 1] ?? ''}`;
    out.set(g, (out.get(g) ?? 0) + 1);
  }
  return out;
}

/** Hệ số Dice trên cặp ký tự liền nhau, 0..1. */
export function similarity(a: string, b: string): number {
  const x = normalizeForEcho(a);
  const y = normalizeForEcho(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if ([...x].length < 2 || [...y].length < 2) return 0;
  const bx = bigrams(x);
  const by = bigrams(y);
  let common = 0;
  let total = 0;
  for (const [g, n] of bx) {
    common += Math.min(n, by.get(g) ?? 0);
    total += n;
  }
  for (const n of by.values()) total += n;
  return (2 * common) / total;
}

export function isEcho(a: { tStartMs: number; text: string }, b: { tStartMs: number; text: string }): boolean {
  return Math.abs(a.tStartMs - b.tStartMs) <= ECHO_WINDOW_MS && similarity(a.text, b.text) >= MIN_SIMILARITY;
}
