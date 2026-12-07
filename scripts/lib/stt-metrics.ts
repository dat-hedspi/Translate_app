/**
 * Chỉ số đo STT cho C02 (NFR-ACC-003, NFR-ACC-004, NFR-PERF-001).
 * - Tiếng Nhật: CER (tính theo ký tự). Tiếng Việt, tiếng Anh: WER (tính theo từ).
 * - Chuẩn hóa: NFKC, chữ thường, bỏ dấu câu / ký hiệu. Giữ dấu thanh tiếng Việt.
 */

export interface RefUtterance {
  speaker: string;
  lang: string;
  start: number;
  end: number;
  text: string;
}

export interface HypSegment {
  speaker: string | null;
  lang: string | null;
  tStart: number;
  tEnd: number;
  text: string;
}

const baseLang = (lang: string | null) => (lang ?? '').split('-')[0]?.toLowerCase() ?? '';
const usesCharUnits = (lang: string) => baseLang(lang) === 'ja';

export function tokenize(text: string, lang: string): string[] {
  const norm = text.normalize('NFKC').toLowerCase();
  if (usesCharUnits(lang)) return Array.from(norm.replace(/[\p{P}\p{S}\s]/gu, ''));
  return norm
    .replace(/[^\p{L}\p{M}\p{N}\s']/gu, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length > 0);
}

export interface EditCounts {
  distance: number;
  sub: number;
  del: number;
  ins: number;
}

export function editDistance(ref: string[], hyp: string[]): EditCounts {
  const n = ref.length;
  const m = hyp.length;
  // dp[i][j] = [distance, sub, del, ins]
  let prev: EditCounts[] = Array.from({ length: m + 1 }, (_, j) => ({ distance: j, sub: 0, del: 0, ins: j }));
  for (let i = 1; i <= n; i++) {
    const cur: EditCounts[] = [{ distance: i, sub: 0, del: i, ins: 0 }];
    for (let j = 1; j <= m; j++) {
      const diag = prev[j - 1] as EditCounts;
      const up = prev[j] as EditCounts;
      const left = cur[j - 1] as EditCounts;
      const same = ref[i - 1] === hyp[j - 1];
      const options: EditCounts[] = [
        { ...diag, distance: diag.distance + (same ? 0 : 1), sub: diag.sub + (same ? 0 : 1) },
        { ...up, distance: up.distance + 1, del: up.del + 1 },
        { ...left, distance: left.distance + 1, ins: left.ins + 1 },
      ];
      cur.push(options.reduce((a, b) => (b.distance < a.distance ? b : a)));
    }
    prev = cur;
  }
  return prev[m] as EditCounts;
}

/** WER hoặc CER tùy ngôn ngữ. */
export function errorRate(ref: string, hyp: string, lang: string): number {
  const r = tokenize(ref, lang);
  return r.length === 0 ? 0 : editDistance(r, tokenize(hyp, lang)).distance / r.length;
}

const overlap = (aStart: number, aEnd: number, bStart: number, bEnd: number) =>
  Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));

/** Gán mỗi đoạn nhận dạng vào câu chuẩn trùng thời gian nhiều nhất (không trùng thì câu gần nhất). */
function assign(ref: RefUtterance[], hyp: HypSegment[]): HypSegment[][] {
  const buckets: HypSegment[][] = ref.map(() => []);
  for (const h of hyp) {
    let best = -1;
    let bestScore = -Infinity;
    ref.forEach((r, i) => {
      const ov = overlap(r.start, r.end, h.tStart, h.tEnd);
      const score = ov > 0 ? ov : -Math.abs((r.start + r.end) / 2 - (h.tStart + h.tEnd) / 2);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    if (best >= 0) buckets[best]?.push(h);
  }
  for (const b of buckets) b.sort((a, c) => a.tStart - c.tStart);
  return buckets;
}

export interface LangScore {
  errors: number;
  refUnits: number;
  rate: number;
  unit: 'CER' | 'WER';
}

export interface AlignResult {
  byLang: Record<string, LangScore>;
  /** Tỉ lệ câu chuẩn được nhận đúng ngôn ngữ (FR-TRN-009). */
  langIdAccuracy: number;
}

export function alignAndScore(ref: RefUtterance[], hyp: HypSegment[]): AlignResult {
  const buckets = assign(ref, hyp);
  const byLang: Record<string, LangScore> = {};
  let langOk = 0;
  ref.forEach((r, i) => {
    const segs = buckets[i] ?? [];
    const hypText = segs.map((s) => s.text).join(' ');
    const refTokens = tokenize(r.text, r.lang);
    const { distance } = editDistance(refTokens, tokenize(hypText, r.lang));
    const score = (byLang[r.lang] ??= { errors: 0, refUnits: 0, rate: 0, unit: usesCharUnits(r.lang) ? 'CER' : 'WER' });
    score.errors += distance;
    score.refUnits += refTokens.length;

    const durByLang = new Map<string, number>();
    for (const s of segs) durByLang.set(baseLang(s.lang), (durByLang.get(baseLang(s.lang)) ?? 0) + (s.tEnd - s.tStart));
    const top = [...durByLang.entries()].sort((a, b) => b[1] - a[1])[0];
    if (top && top[0] === baseLang(r.lang)) langOk++;
  });
  for (const s of Object.values(byLang)) s.rate = s.refUnits === 0 ? 0 : s.errors / s.refUnits;
  return { byLang, langIdAccuracy: ref.length === 0 ? 0 : langOk / ref.length };
}

/** Người nói chiếm nhiều thời gian nhất trong mỗi câu chuẩn. */
function dominantSpeakers(ref: RefUtterance[], hyp: HypSegment[]): (string | null)[] {
  return ref.map((r) => {
    const dur = new Map<string | null, number>();
    for (const h of hyp) {
      const ov = overlap(r.start, r.end, h.tStart, h.tEnd);
      if (ov > 0) dur.set(h.speaker, (dur.get(h.speaker) ?? 0) + ov);
    }
    return [...dur.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  });
}

/**
 * NFR-ACC-003: tỉ lệ câu gắn đúng người nói. Nhãn của nhà cung cấp (Guest-1…) được ghép với
 * người nói chuẩn theo cách ghép cho nhiều câu đúng nhất (mỗi nhãn ghép tối đa một người).
 */
export function speakerAccuracy(ref: RefUtterance[], hyp: HypSegment[]): number {
  if (ref.length === 0) return 0;
  const dominant = dominantSpeakers(ref, hyp);
  const hypSpeakers = [...new Set(dominant.filter((s): s is string => s !== null))];
  const refSpeakers = [...new Set(ref.map((r) => r.speaker))];

  const count = new Map<string, number>();
  dominant.forEach((h, i) => {
    if (h !== null) {
      const key = `${h}\u0000${ref[i]?.speaker}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
  });
  const pairs = (h: string, r: string) => count.get(`${h}\u0000${r}`) ?? 0;

  let best = 0;
  if (hypSpeakers.length <= 8) {
    const used = new Set<string>();
    const search = (idx: number, acc: number) => {
      if (idx === hypSpeakers.length) {
        best = Math.max(best, acc);
        return;
      }
      const h = hypSpeakers[idx] as string;
      search(idx + 1, acc); // nhãn này không ghép với ai
      for (const r of refSpeakers) {
        if (used.has(r)) continue;
        used.add(r);
        search(idx + 1, acc + pairs(h, r));
        used.delete(r);
      }
    };
    search(0, 0);
  } else {
    // Nhiều nhãn bất thường: ghép tham lam theo số câu trùng.
    const all = hypSpeakers.flatMap((h) => refSpeakers.map((r) => ({ h, r, n: pairs(h, r) })));
    all.sort((a, b) => b.n - a.n);
    const usedH = new Set<string>();
    const usedR = new Set<string>();
    for (const p of all) {
      if (usedH.has(p.h) || usedR.has(p.r)) continue;
      usedH.add(p.h);
      usedR.add(p.r);
      best += p.n;
    }
  }
  return best / ref.length;
}

/** Percentile nội suy tuyến tính. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] as number;
  const b = sorted[hi] as number;
  return a + (b - a) * (pos - lo);
}
