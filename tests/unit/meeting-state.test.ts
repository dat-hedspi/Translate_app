import { describe, expect, it } from 'vitest';
import { isUnfinished, nextMeetingState, type MeetingAction, type MeetingState } from '@shared/meeting-state';
import { countTerminators, TranslationAligner } from '../../src/main/meeting/translation-aligner';

const STATES: MeetingState[] = ['active', 'paused', 'interrupted', 'ended'];
const ACTIONS: MeetingAction[] = ['pause', 'resume', 'interrupt', 'end'];

/** AT-C07: bảng đầy đủ 4 trạng thái × 4 thao tác. */
const EXPECTED: Record<MeetingState, Record<MeetingAction, MeetingState | null>> = {
  active: { pause: 'paused', resume: null, interrupt: 'interrupted', end: 'ended' },
  paused: { pause: null, resume: 'active', interrupt: 'interrupted', end: 'ended' },
  interrupted: { pause: null, resume: 'active', interrupt: null, end: 'ended' },
  ended: { pause: null, resume: null, interrupt: null, end: null },
};

describe('AT-C07: máy trạng thái cuộc họp', () => {
  for (const s of STATES) {
    for (const a of ACTIONS) {
      const want = EXPECTED[s][a];
      it(`${s} --${a}--> ${want ?? 'không hợp lệ'}`, () => {
        expect(nextMeetingState(s, a)).toBe(want);
      });
    }
  }

  it('FR-MEET-017/018: chỉ "ended" là đã kết thúc', () => {
    expect(STATES.filter(isUnfinished)).toEqual(['active', 'paused', 'interrupted']);
  });
});

describe('FR-TRN-005/006: ghép bản dịch Soniox vào từng câu', () => {
  function setup(maxLag?: number) {
    const out: [number, string | null, boolean][] = [];
    const a = new TranslationAligner((k, t, f) => out.push([k, t, f]), maxLag);
    return { a, out, finals: () => out.filter((o) => o[2]).map((o) => [o[0], o[1]]) };
  }

  it('đếm dấu kết câu của cả ba ngôn ngữ', () => {
    expect(countTerminators('Hello. How are you?')).toBe(2);
    expect(countTerminators('こんにちは。元気ですか？')).toBe(2);
    expect(countTerminators('Xin chào')).toBe(0);
    expect(countTerminators('「はい。」')).toBe(1);
  });

  it('bản dịch dồn vào câu đầu hàng, đủ dấu kết câu thì chốt', () => {
    const { a, finals } = setup();
    a.enqueue(1, 'こんにちは。');
    a.pushTranslation('Xin ', '');
    a.pushTranslation('chào.', '');
    expect(finals()).toEqual([[1, 'Xin chào.']]);
    expect(a.waiting).toBe(0);
  });

  it('phần dư chuyển sang câu kế tiếp', () => {
    const { a, finals } = setup();
    a.enqueue(1, 'はい。');
    a.enqueue(2, '分かりました。');
    a.pushTranslation('Vâng. Tôi hiểu', '');
    expect(finals()).toEqual([[1, 'Vâng.']]);
    a.pushTranslation(' rồi.', '');
    expect(finals()).toEqual([
      [1, 'Vâng.'],
      [2, 'Tôi hiểu rồi.'],
    ]);
  });

  it('bản dịch đến trước khi câu chốt thì gắn vào câu kế tiếp', () => {
    const { a, finals } = setup();
    a.pushTranslation('Cảm ơn.', '');
    a.enqueue(7, 'ありがとう。');
    expect(finals()).toEqual([[7, 'Cảm ơn.']]);
  });

  it('bản dịch tạm hiện ở câu đầu hàng (final = false)', () => {
    const { a, out } = setup();
    a.enqueue(1, 'はい。');
    a.pushTranslation('', 'Vâ');
    a.pushTranslation('Vâng', ' ạ');
    expect(out).toEqual([
      [1, 'Vâ', false],
      [1, 'Vâng ạ', false],
    ]);
  });

  it('chống kẹt: hàng đợi dài quá maxLag thì chốt câu đầu với phần đã có', () => {
    const { a, finals } = setup(2);
    a.enqueue(1, 'A。');
    a.pushTranslation('Một phần', '');
    a.enqueue(2, 'B。');
    a.enqueue(3, 'C。');
    expect(finals()).toEqual([[1, 'Một phần']]);
  });

  it('flush: câu chưa có chữ nào báo null (thất bại, FR-TRN-011)', () => {
    const { a, finals } = setup();
    a.enqueue(1, 'A。');
    a.enqueue(2, 'B。');
    a.pushTranslation('Câu một', '');
    a.flush();
    expect(finals()).toEqual([
      [1, 'Câu một'],
      [2, null],
    ]);
  });
});
