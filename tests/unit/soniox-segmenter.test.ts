import { describe, expect, it } from 'vitest';
import { SonioxSegmenter, type SonioxToken } from '../../src/main/providers/stt/soniox-segmenter';
import type { SttEvent } from '../../src/main/providers/stt/types';

const tok = (text: string, o: Partial<SonioxToken> = {}): SonioxToken => ({
  text,
  is_final: true,
  start_ms: 0,
  end_ms: 0,
  confidence: 0.9,
  speaker: '1',
  language: 'ja',
  ...o,
});

function run(messages: SonioxToken[][]): SttEvent[] {
  const out: SttEvent[] = [];
  const seg = new SonioxSegmenter((e) => out.push(e));
  for (const m of messages) seg.push(m);
  seg.flush();
  return out;
}

describe('SonioxSegmenter: lời gốc', () => {
  it('FR-TRN-002 / 003: token tạm thành partial, <end> chốt câu', () => {
    const events = run([
      [tok('こんにちは', { is_final: false, start_ms: 100, end_ms: 600 })],
      [
        tok('こんにちは', { start_ms: 100, end_ms: 600, confidence: 0.8 }),
        tok('。', { start_ms: 600, end_ms: 650, confidence: 1 }),
        tok('<end>'),
      ],
    ]);
    expect(events).toEqual([
      {
        type: 'partial',
        segmentId: 's1',
        text: 'こんにちは',
        lang: 'ja-JP',
        speaker: '1',
        confidence: null,
        tStart: 0.1,
        tEnd: 0.6,
      },
      {
        type: 'final',
        segmentId: 's1',
        text: 'こんにちは。',
        lang: 'ja-JP',
        speaker: '1',
        confidence: 0.9,
        tStart: 0.1,
        tEnd: 0.65,
      },
    ]);
  });

  it('token tạm được thay thế ở mỗi tin, token chốt chỉ nối thêm', () => {
    const events = run([
      [tok('Xin', { is_final: false, language: 'vi' })],
      [tok('Xin', { language: 'vi' }), tok(' chào', { is_final: false, language: 'vi' })],
      [tok(' chào anh', { is_final: false, language: 'vi' })],
    ]);
    expect(events.filter((e) => e.type === 'partial').map((e) => e.type === 'partial' && e.text)).toEqual([
      'Xin',
      'Xin chào',
      'Xin chào anh',
    ]);
    // flush khi dừng: phần đã chốt thành câu final (bỏ phần tạm chưa chốt).
    expect(events.at(-1)).toMatchObject({ type: 'final', text: 'Xin', lang: 'vi-VN' });
  });

  it('FR-SPK-001: đổi người nói giữa các token chốt thì tách câu', () => {
    const events = run([
      [tok('Hello.', { speaker: '1', language: 'en' }), tok(' Hi.', { speaker: '2', language: 'en' }), tok('<end>')],
    ]);
    const finals = events.filter((e) => e.type === 'final');
    expect(finals.map((e) => e.type === 'final' && [e.segmentId, e.text, e.speaker])).toEqual([
      ['s1', 'Hello.', '1'],
      ['s2', 'Hi.', '2'],
    ]);
  });

  it('FR-SPK-005: token không có speaker thì speaker = null', () => {
    const events = run([[tok('a', { speaker: undefined }), tok('<end>')]]);
    expect(events.at(-1)).toMatchObject({ type: 'final', speaker: null });
  });

  it('<fin> (chốt thủ công) cũng kết thúc câu; câu rỗng không phát', () => {
    const events = run([[tok('<fin>')], [tok('a'), tok('<fin>')]]);
    expect(events.filter((e) => e.type === 'final')).toHaveLength(1);
  });
});

describe('SonioxSegmenter: bản dịch', () => {
  it('chuyển tiếp token dịch theo thứ tự: phần chốt nối thêm, phần tạm thay thế', () => {
    const events = run([
      [
        tok('今日は', { language: 'ja', translation_status: 'original' }),
        tok('Hôm', { language: 'vi', translation_status: 'translation', source_language: 'ja' }),
        tok(' nay', { language: 'vi', translation_status: 'translation', is_final: false }),
      ],
    ]);
    const tr = events.filter((e) => e.type === 'translation');
    expect(tr).toEqual([{ type: 'translation', finalText: 'Hôm', pendingText: ' nay', lang: 'vi-VN' }]);
    // Token dịch không lẫn vào lời gốc.
    expect(events.find((e) => e.type === 'partial')).toMatchObject({ text: '今日は' });
    expect(events.at(-1)).toMatchObject({ type: 'final', text: '今日は' });
  });
});
