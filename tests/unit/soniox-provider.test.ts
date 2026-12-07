import { describe, expect, it } from 'vitest';
import { SonioxSttProvider, type SocketLike } from '../../src/main/providers/stt/soniox';
import type { SttError, SttEvent } from '../../src/main/providers/stt/types';

class FakeSocket implements SocketLike {
  sent: (string | Uint8Array)[] = [];
  closed = false;
  private handlers: { [K in 'open' | 'message' | 'close' | 'error']?: ((arg?: unknown) => void)[] } = {};

  constructor(
    readonly url: string,
    readonly headers: Record<string, string>,
  ) {}

  on(event: 'open' | 'message' | 'close' | 'error', fn: (arg?: unknown) => void): void {
    (this.handlers[event] ??= []).push(fn);
  }
  send(data: string | Uint8Array): void {
    this.sent.push(data);
    if (data === '') queueMicrotask(() => this.serverSends({ tokens: [], finished: true }));
  }
  close(): void {
    this.closed = true;
    this.fire('close');
  }
  fire(event: 'open' | 'message' | 'close' | 'error', arg?: unknown): void {
    for (const fn of this.handlers[event] ?? []) fn(arg);
  }
  serverSends(msg: unknown): void {
    this.fire('message', Buffer.from(JSON.stringify(msg)));
  }
}

function setup() {
  let socket: FakeSocket | null = null;
  const provider = new SonioxSttProvider({
    apiKey: 'test-key',
    connect: (url, headers) => {
      socket = new FakeSocket(url, headers);
      queueMicrotask(() => socket?.fire('open'));
      return socket;
    },
  });
  return { provider, socket: () => socket as unknown as FakeSocket };
}

describe('SonioxSttProvider', () => {
  it('kết nối đúng URL, xác thực bằng header, gửi cấu hình đầu tiên đúng tài liệu', async () => {
    const { provider, socket } = setup();
    await provider.start({
      languages: ['ja-JP', 'vi-VN'],
      phraseList: ['見積もり'],
      translation: { type: 'two_way', languageA: 'ja-JP', languageB: 'vi-VN' },
    });
    const s = socket();
    expect(s.url).toBe('wss://stt-rt.soniox.com/transcribe-websocket');
    expect(s.headers).toEqual({ Authorization: 'Bearer test-key' });
    const config = JSON.parse(s.sent[0] as string) as Record<string, unknown>;
    expect(config).toEqual({
      model: 'stt-rt-v6',
      audio_format: 'pcm_s16le',
      sample_rate: 16000,
      num_channels: 1,
      language_hints: ['ja', 'vi'],
      enable_language_identification: true,
      enable_speaker_diarization: true,
      enable_endpoint_detection: true,
      context: { terms: ['見積もり'] },
      translation: { type: 'two_way', language_a: 'ja', language_b: 'vi' },
    });
    // Không bao giờ gửi key trong nội dung (trường api_key đã deprecated).
    expect(JSON.stringify(s.sent)).not.toContain('test-key');
  });

  it('gửi âm thanh dạng nhị phân, nhận token thành sự kiện, dừng bằng frame rỗng và chờ finished', async () => {
    const { provider, socket } = setup();
    const session = await provider.start({ languages: ['vi-VN'], phraseList: [] });
    const events: SttEvent[] = [];
    session.onEvent((e) => events.push(e));

    session.write(new Int16Array([1, -1]));
    const audio = socket().sent[1] as Uint8Array;
    expect(audio).toBeInstanceOf(Uint8Array);
    expect(Array.from(audio)).toEqual([1, 0, 255, 255]);

    socket().serverSends({
      tokens: [
        { text: 'Xin chào.', is_final: true, start_ms: 0, end_ms: 800, speaker: '1', language: 'vi' },
        { text: '<end>', is_final: true },
      ],
    });
    expect(events.at(-1)).toMatchObject({ type: 'final', text: 'Xin chào.', lang: 'vi-VN' });

    await session.stop();
    expect(socket().sent.at(-1)).toBe('');
    expect(socket().closed).toBe(true);
    expect(() => session.write(new Int16Array(2))).toThrow();
  });

  it('không gửi context / translation khi không cần', async () => {
    const { provider, socket } = setup();
    await provider.start({ languages: ['en-US'], phraseList: [] });
    const config = JSON.parse(socket().sent[0] as string) as Record<string, unknown>;
    expect(config).not.toHaveProperty('context');
    expect(config).not.toHaveProperty('translation');
  });

  it('phân loại lỗi do Soniox trả về', async () => {
    const cases: [number, string, SttError['code']][] = [
      [401, 'unauthenticated', 'auth'],
      [402, 'organization_balance_exhausted', 'quota'],
      [429, 'limit_exceeded', 'quota'],
      [408, 'request_timeout', 'network'],
      [503, 'service_unavailable', 'network'],
      [400, 'invalid_request', 'unknown'],
    ];
    for (const [code, type, expected] of cases) {
      const { provider, socket } = setup();
      const session = await provider.start({ languages: ['vi-VN'], phraseList: [] });
      const errors: SttError[] = [];
      session.onError((e) => errors.push(e));
      socket().serverSends({ error_code: code, error_type: type, error_message: 'x' });
      socket().fire('close'); // server đóng sau khi gửi lỗi: không báo thêm lỗi thứ hai
      expect(errors).toEqual([{ code: expected, message: `${code} ${type}: x` }]);
    }
  });

  it('mất kết nối bất ngờ thì báo lỗi network', async () => {
    const { provider, socket } = setup();
    const session = await provider.start({ languages: ['vi-VN'], phraseList: [] });
    const errors: SttError[] = [];
    session.onError((e) => errors.push(e));
    socket().fire('close');
    expect(errors.map((e) => e.code)).toEqual(['network']);
  });
});
