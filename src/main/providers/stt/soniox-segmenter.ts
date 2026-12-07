import type { SttEvent, SttSegmentEvent } from './types';

/** Token trong phản hồi WebSocket của Soniox (docs.soniox.com/stt/api-reference/websocket-api). */
export interface SonioxToken {
  text: string;
  is_final: boolean;
  start_ms?: number | undefined;
  end_ms?: number | undefined;
  confidence?: number | undefined;
  speaker?: string | undefined;
  language?: string | undefined;
  translation_status?: 'none' | 'original' | 'translation' | undefined;
  source_language?: string | undefined;
}

const LOCALES: Record<string, string> = { vi: 'vi-VN', en: 'en-US', ja: 'ja-JP' };
const toLocale = (lang: string | undefined) => (lang ? (LOCALES[lang] ?? lang) : null);
const isMarker = (t: SonioxToken) => t.text === '<end>' || t.text === '<fin>';

function majority(values: (string | undefined)[]): string | undefined {
  const count = new Map<string, number>();
  for (const v of values) if (v) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/**
 * Ghép token Soniox thành câu (SttSegmentEvent) và chuyển tiếp bản dịch (SttTranslationEvent).
 * Quy tắc theo tài liệu Soniox: token chốt chỉ gửi một lần (nối thêm), token tạm gửi lại mỗi tin (thay thế).
 * Câu kết thúc khi gặp `<end>` (endpoint detection), `<fin>` (chốt thủ công) hoặc khi đổi người nói.
 */
export class SonioxSegmenter {
  private finals: SonioxToken[] = [];
  private pending: SonioxToken[] = [];
  private counter = 0;
  private lastPartial = '';

  constructor(private readonly emit: (e: SttEvent) => void) {}

  push(tokens: SonioxToken[]): void {
    const originals = tokens.filter((t) => t.translation_status !== 'translation');
    const translations = tokens.filter((t) => t.translation_status === 'translation');

    this.pending = [];
    for (const t of originals) {
      if (!t.is_final) {
        if (!isMarker(t)) this.pending.push(t);
        continue;
      }
      if (isMarker(t)) {
        this.closeSegment();
        continue;
      }
      const current = this.finals[0]?.speaker;
      if (this.finals.length > 0 && t.speaker !== undefined && current !== undefined && t.speaker !== current) {
        this.closeSegment();
      }
      this.finals.push(t);
    }
    this.emitPartial();

    if (translations.length > 0) {
      const finalText = translations
        .filter((t) => t.is_final !== false && !isMarker(t))
        .map((t) => t.text)
        .join('');
      const pendingText = translations
        .filter((t) => t.is_final === false && !isMarker(t))
        .map((t) => t.text)
        .join('');
      this.emit({
        type: 'translation',
        finalText,
        pendingText,
        lang: toLocale(majority(translations.map((t) => t.language))),
      });
    }
  }

  /** Khi phiên kết thúc: chốt phần đã final còn lại thành câu. */
  flush(): void {
    this.pending = [];
    this.closeSegment();
  }

  private segmentId(): string {
    return `s${this.counter + 1}`;
  }

  private describe(tokens: SonioxToken[], type: SttSegmentEvent['type']): SttSegmentEvent {
    const timed = tokens.filter((t) => t.start_ms !== undefined);
    const confidences = tokens.map((t) => t.confidence).filter((c): c is number => typeof c === 'number');
    return {
      type,
      segmentId: this.segmentId(),
      text: tokens
        .map((t) => t.text)
        .join('')
        .trim(),
      lang: toLocale(majority(tokens.map((t) => t.language))),
      speaker: majority(tokens.map((t) => t.speaker)) ?? null,
      confidence:
        type === 'final' && confidences.length > 0 ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null,
      tStart: (timed[0]?.start_ms ?? 0) / 1000,
      tEnd: (timed.at(-1)?.end_ms ?? timed.at(-1)?.start_ms ?? 0) / 1000,
    };
  }

  private emitPartial(): void {
    const tokens = [...this.finals, ...this.pending];
    const event = this.describe(tokens, 'partial');
    if (event.text === '' || event.text === this.lastPartial) return;
    this.lastPartial = event.text;
    this.emit(event);
  }

  private closeSegment(): void {
    if (this.finals.length > 0) {
      const event = this.describe(this.finals, 'final');
      if (event.text !== '') {
        this.emit(event);
        this.counter++;
      }
    }
    this.finals = [];
    this.lastPartial = '';
  }
}
