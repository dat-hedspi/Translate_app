import { describe, expect, it } from 'vitest';
import { FakeSttProvider, parseSttScript } from '../../src/main/providers/stt/fake';
import type { SttEvent } from '../../src/main/providers/stt/types';

const script = parseSttScript({
  events: [
    {
      at: 0.3,
      type: 'partial',
      segmentId: 's1',
      text: 'こんにちは',
      lang: 'ja-JP',
      speaker: '1',
      tStart: 0.1,
      tEnd: 0.3,
    },
    {
      at: 0.6,
      type: 'partial',
      segmentId: 's1',
      text: 'こんにちは、今日は',
      lang: 'ja-JP',
      speaker: '1',
      tStart: 0.1,
      tEnd: 0.6,
    },
    {
      at: 1.0,
      type: 'final',
      segmentId: 's1',
      text: 'こんにちは、今日はよろしくお願いします。',
      lang: 'ja-JP',
      speaker: '1',
      confidence: 0.92,
      tStart: 0.1,
      tEnd: 1.0,
    },
    {
      at: 1.5,
      type: 'final',
      segmentId: 's2',
      text: 'Xin chào.',
      lang: 'vi-VN',
      speaker: null,
      tStart: 1.2,
      tEnd: 1.5,
    },
  ],
});

const frame = () => new Int16Array(1600); // 100 ms

describe('FakeSttProvider', () => {
  it('AT-C02 / FR-TRN-002, 003: phát partial → partial → final theo đúng thời điểm âm thanh', async () => {
    const session = await new FakeSttProvider(script).start({ languages: ['ja-JP', 'vi-VN'], phraseList: [] });
    const got: SttEvent[] = [];
    session.onEvent((e) => got.push(e));

    for (let i = 0; i < 5; i++) session.write(frame()); // 0.5 s
    expect(got.map((e) => [e.type, e.type === 'translation' ? e.finalText : e.text])).toEqual([
      ['partial', 'こんにちは'],
    ]);

    for (let i = 0; i < 5; i++) session.write(frame()); // 1.0 s
    expect(got.map((e) => e.type)).toEqual(['partial', 'partial', 'final']);
    expect(got[2]).toMatchObject({ segmentId: 's1', confidence: 0.92, speaker: '1', lang: 'ja-JP' });
  });

  it('FR-SPK-005: speaker null giữ nguyên để tầng trên gắn "Không xác định"', async () => {
    const session = await new FakeSttProvider(script).start({ languages: ['vi-VN'], phraseList: [] });
    const got: SttEvent[] = [];
    session.onEvent((e) => got.push(e));
    for (let i = 0; i < 15; i++) session.write(frame());
    expect(got.at(-1)).toMatchObject({ segmentId: 's2', speaker: null, confidence: null });
  });

  it('dừng thì phát nốt các sự kiện còn lại và không nhận thêm âm thanh', async () => {
    const session = await new FakeSttProvider(script).start({ languages: ['ja-JP'], phraseList: [] });
    const got: SttEvent[] = [];
    session.onEvent((e) => got.push(e));
    session.write(frame());
    await session.stop();
    expect(got).toHaveLength(4);
    expect(() => session.write(frame())).toThrow();
  });

  it('kịch bản sai định dạng thì báo lỗi rõ ràng', () => {
    expect(() => parseSttScript({ events: [{ at: 'x' }] })).toThrow();
  });

  it('ghi lại ngôn ngữ và phrase list được yêu cầu để test kiểm tra', async () => {
    const provider = new FakeSttProvider(script);
    await provider.start({ languages: ['ja-JP', 'vi-VN'], phraseList: ['見積もり'] });
    expect(provider.lastOptions).toEqual({ languages: ['ja-JP', 'vi-VN'], phraseList: ['見積もり'] });
  });
});
