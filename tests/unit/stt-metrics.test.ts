import { describe, expect, it } from 'vitest';
import {
  alignAndScore,
  editDistance,
  errorRate,
  percentile,
  speakerAccuracy,
  tokenize,
  type HypSegment,
  type RefUtterance,
} from '../../scripts/lib/stt-metrics';

describe('chuẩn hóa và tách đơn vị', () => {
  it('tiếng Việt: giữ dấu, bỏ dấu câu, chữ thường, tách theo từ', () => {
    expect(tokenize('Xin chào, ANH Nam!', 'vi-VN')).toEqual(['xin', 'chào', 'anh', 'nam']);
  });

  it('tiếng Nhật: tách theo ký tự, bỏ dấu câu và khoảng trắng, chuẩn hóa toàn/bán độ rộng', () => {
    expect(tokenize('今日は、ＡＢＣ です。', 'ja-JP')).toEqual(['今', '日', 'は', 'a', 'b', 'c', 'で', 'す']);
  });

  it('tiếng Anh: giữ dấu nháy trong từ', () => {
    expect(tokenize("Let's go. OK?", 'en-US')).toEqual(["let's", 'go', 'ok']);
  });
});

describe('khoảng cách sửa', () => {
  it('đếm đúng thay thế, xóa, chèn', () => {
    expect(editDistance(['a', 'b', 'c'], ['a', 'x', 'c', 'd'])).toEqual({ distance: 2, sub: 1, del: 0, ins: 1 });
    expect(editDistance(['a', 'b'], [])).toEqual({ distance: 2, sub: 0, del: 2, ins: 0 });
  });

  it('NFR-ACC-004: WER = lỗi / số từ chuẩn', () => {
    expect(errorRate('xin chào anh nam', 'xin chào em nam', 'vi-VN')).toBeCloseTo(0.25);
    expect(errorRate('今日は', '今日わ', 'ja-JP')).toBeCloseTo(1 / 3);
  });
});

const ref: RefUtterance[] = [
  { speaker: 'A', lang: 'ja-JP', start: 0, end: 3, text: 'よろしくお願いします' },
  { speaker: 'B', lang: 'vi-VN', start: 4, end: 6, text: 'xin chào anh' },
  { speaker: 'A', lang: 'ja-JP', start: 7, end: 9, text: 'ありがとう' },
];

const hyp: HypSegment[] = [
  { speaker: 'Guest-1', lang: 'ja-JP', tStart: 0.1, tEnd: 2.9, text: 'よろしくお願いします。' },
  { speaker: 'Guest-2', lang: 'vi-VN', tStart: 4.2, tEnd: 6, text: 'Xin chào em.' },
  { speaker: 'Guest-2', lang: 'ja-JP', tStart: 7, tEnd: 9, text: 'ありがとう。' },
];

describe('gióng hàng câu và chấm điểm', () => {
  it('gom lỗi theo ngôn ngữ của câu chuẩn', () => {
    const r = alignAndScore(ref, hyp);
    expect(r.byLang['ja-JP']).toMatchObject({ errors: 0, refUnits: 15 });
    expect(r.byLang['vi-VN']).toMatchObject({ errors: 1, refUnits: 3 });
    expect(r.langIdAccuracy).toBe(1);
  });

  it('câu không có kết quả nhận dạng tính là xóa toàn bộ', () => {
    const r = alignAndScore(ref, hyp.slice(0, 2));
    expect(r.byLang['ja-JP']).toMatchObject({ errors: 5, refUnits: 15 });
  });

  it('NFR-ACC-003: độ chính xác người nói theo cách ghép nhãn tốt nhất', () => {
    // Guest-1→A, Guest-2→B: câu 3 (A) bị gắn Guest-2 → sai 1/3.
    expect(speakerAccuracy(ref, hyp)).toBeCloseTo(2 / 3);
  });

  it('speaker null luôn tính sai', () => {
    expect(
      speakerAccuracy(
        ref,
        hyp.map((h) => ({ ...h, speaker: null })),
      ),
    ).toBe(0);
  });
});

describe('percentile', () => {
  it('p50 / p90', () => {
    const xs = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    expect(percentile(xs, 50)).toBe(5.5);
    expect(percentile(xs, 90)).toBeCloseTo(9.1);
    expect(percentile([], 50)).toBeNaN();
  });
});
