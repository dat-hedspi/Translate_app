import { z } from 'zod';
import { TARGET_SAMPLE_RATE } from '@shared/audio/types';
import { TypedEmitter } from '../../audio/emitter';
import type { SttError, SttEvent, SttProvider, SttSegmentEvent, SttSession, SttStartOptions } from './types';

/**
 * Kịch bản cho FakeSttProvider (CLAUDE.md: test chỉ dùng Fake).
 * `at` là thời điểm âm thanh (giây) mà sự kiện được phát; Fake tính thời gian theo số mẫu đã nhận.
 */
const scriptEventSchema = z.object({
  at: z.number().nonnegative(),
  type: z.enum(['partial', 'final']),
  segmentId: z.string().min(1),
  text: z.string(),
  lang: z.string().nullable().default(null),
  speaker: z.string().nullable().default(null),
  confidence: z.number().min(0).max(1).nullable().default(null),
  tStart: z.number().nonnegative(),
  tEnd: z.number().nonnegative(),
});

/** Bản dịch trong cùng luồng (Soniox, ADR-004): `finalText` nối tiếp, `pendingText` thay thế. */
const scriptTranslationSchema = z.object({
  at: z.number().nonnegative(),
  type: z.literal('translation'),
  finalText: z.string().default(''),
  pendingText: z.string().default(''),
  lang: z.string().nullable().default(null),
});

const scriptSchema = z.object({ events: z.array(z.union([scriptTranslationSchema, scriptEventSchema])) });

export type SttScript = z.infer<typeof scriptSchema>;

export function parseSttScript(data: unknown): SttScript {
  const script = scriptSchema.parse(data);
  script.events.sort((a, b) => a.at - b.at);
  return script;
}

class FakeSttSession extends TypedEmitter<{ event: SttEvent; error: SttError }> implements SttSession {
  private samples = 0;
  private next = 0;
  private stopped = false;

  constructor(
    private readonly script: SttScript,
    private readonly stopGraceSeconds: number,
  ) {
    super();
  }

  write(pcm: Int16Array): void {
    if (this.stopped) throw new Error('Phiên STT đã dừng');
    this.samples += pcm.length;
    this.flushUntil(this.samples / TARGET_SAMPLE_RATE);
  }

  async stop(): Promise<void> {
    if (this.stopped) return;
    this.flushUntil(this.samples / TARGET_SAMPLE_RATE + this.stopGraceSeconds);
    this.stopped = true;
  }

  onEvent(listener: (e: SttEvent) => void): () => void {
    return this.on('event', listener);
  }

  onError(listener: (e: SttError) => void): () => void {
    return this.on('error', listener);
  }

  /** Cho test giả lập lỗi nhà cung cấp. */
  failWith(error: SttError): void {
    this.emit('error', error);
  }

  private flushUntil(seconds: number): void {
    const events = this.script.events;
    while (this.next < events.length && (events[this.next]?.at ?? Infinity) <= seconds + 1e-9) {
      const e = events[this.next] as SttScript['events'][number];
      this.next++;
      if (e.type === 'translation') {
        this.emit('event', { type: 'translation', finalText: e.finalText, pendingText: e.pendingText, lang: e.lang });
        continue;
      }
      const event: SttSegmentEvent = {
        type: e.type,
        segmentId: e.segmentId,
        text: e.text,
        lang: e.lang,
        speaker: e.speaker,
        confidence: e.confidence,
        tStart: e.tStart,
        tEnd: e.tEnd,
      };
      this.emit('event', event);
    }
  }
}

export class FakeSttProvider implements SttProvider {
  readonly name = 'fake';
  lastOptions: SttStartOptions | null = null;
  lastSession: FakeSttSession | null = null;
  /** C09: giả lập mất mạng, không mở được phiên. */
  offline = false;

  /**
   * `stopGraceSeconds`: khi dừng, phát nốt các sự kiện trong khoảng này sau thời điểm âm thanh cuối
   * (giống Soniox trả nốt câu đang nói). Mặc định phát hết kịch bản.
   */
  constructor(
    private readonly script: SttScript,
    private readonly stopGraceSeconds = Infinity,
  ) {}

  async start(options: SttStartOptions): Promise<SttSession> {
    if (this.offline) throw new Error('Không kết nối được (giả lập mất mạng)');
    this.lastOptions = { ...options, languages: [...options.languages], phraseList: [...options.phraseList] };
    this.lastSession = new FakeSttSession(this.script, this.stopGraceSeconds);
    return this.lastSession;
  }
}
