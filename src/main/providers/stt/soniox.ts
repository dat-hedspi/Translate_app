import WebSocket from 'ws';
import { TypedEmitter } from '../../audio/emitter';
import { SonioxSegmenter, type SonioxToken } from './soniox-segmenter';
import type { SttError, SttEvent, SttLanguage, SttProvider, SttSession, SttStartOptions } from './types';

/**
 * ADR-003 (C02): Soniox real-time WebSocket API, model stt-rt-v6.
 * Theo docs.soniox.com (đọc ngày 2026-12-07):
 * - URL `wss://stt-rt.soniox.com/transcribe-websocket`, xác thực bằng header `Authorization: Bearer <key>`
 *   (trường `api_key` trong cấu hình đã deprecated, bị từ chối từ 2027-01-15);
 * - tin đầu là cấu hình JSON, sau đó là các frame âm thanh nhị phân (pcm_s16le 16 kHz mono);
 * - kết thúc: gửi frame văn bản rỗng, chờ tin `finished: true` rồi server tự đóng;
 * - lỗi: tin JSON có `error_code`, `error_type`, `error_message`, sau đó server đóng kết nối.
 * Không ghi key hay nội dung lời nói vào log.
 */
export const SONIOX_URL = 'wss://stt-rt.soniox.com/transcribe-websocket';
export const SONIOX_MODEL = 'stt-rt-v6';

export interface SocketLike {
  on(event: 'open' | 'message' | 'close' | 'error', fn: (arg?: unknown) => void): void;
  send(data: string | Uint8Array): void;
  close(): void;
}

export interface SonioxConfig {
  apiKey: string;
  /** Bật phát hiện hết câu (`<end>`). Tài liệu Soniox: tắt thì phân biệt người nói chính xác hơn. */
  endpointDetection?: boolean;
  /** Cho test thay socket thật. */
  connect?: (url: string, headers: Record<string, string>) => SocketLike;
}

const toSonioxLang = (l: SttLanguage) => l.split('-')[0] as string;

export function buildSonioxConfig(options: SttStartOptions, endpointDetection: boolean): Record<string, unknown> {
  const config: Record<string, unknown> = {
    model: SONIOX_MODEL,
    audio_format: 'pcm_s16le',
    sample_rate: 16000,
    num_channels: 1,
    language_hints: options.languages.map(toSonioxLang),
    enable_language_identification: true,
    enable_speaker_diarization: true,
    enable_endpoint_detection: endpointDetection,
  };
  const context: Record<string, unknown> = {};
  if (options.phraseList.length > 0) context['terms'] = options.phraseList;
  if (options.translationTerms?.length) context['translation_terms'] = options.translationTerms;
  if (Object.keys(context).length > 0) config['context'] = context;
  const tr = options.translation;
  if (tr?.type === 'two_way') {
    config['translation'] = {
      type: 'two_way',
      language_a: toSonioxLang(tr.languageA),
      language_b: toSonioxLang(tr.languageB),
    };
  } else if (tr?.type === 'one_way') {
    config['translation'] = { type: 'one_way', target_language: toSonioxLang(tr.target) };
  }
  return config;
}

export function mapSonioxError(code: number, type: string, message: string): SttError {
  const kind: SttError['code'] =
    code === 401 || code === 403
      ? 'auth'
      : code === 402 || code === 429
        ? 'quota'
        : code === 408 || code === 500 || code === 503
          ? 'network'
          : 'unknown';
  return { code: kind, message: `${code} ${type}: ${message}` };
}

const defaultConnect = (url: string, headers: Record<string, string>): SocketLike => new WebSocket(url, { headers });

export class SonioxSttProvider implements SttProvider {
  readonly name = 'soniox';

  constructor(private readonly config: SonioxConfig) {}

  async start(options: SttStartOptions): Promise<SttSession> {
    if (options.languages.length === 0) throw new Error('Cần ít nhất một ngôn ngữ');
    const connect = this.config.connect ?? defaultConnect;
    const socket = connect(SONIOX_URL, { Authorization: `Bearer ${this.config.apiKey}` });
    const session = new SonioxSession(socket);
    await session.open(buildSonioxConfig(options, this.config.endpointDetection ?? true));
    return session;
  }
}

interface SonioxMessage {
  tokens?: SonioxToken[];
  finished?: boolean;
  error_code?: number;
  error_type?: string;
  error_message?: string;
}

class SonioxSession extends TypedEmitter<{ event: SttEvent; error: SttError }> implements SttSession {
  private readonly segmenter = new SonioxSegmenter((e) => this.emit('event', e));
  private stopped = false;
  private closed = false;
  private errored = false;
  private finished: Promise<void>;
  private resolveFinished: () => void = () => undefined;

  constructor(private readonly socket: SocketLike) {
    super();
    this.finished = new Promise((r) => (this.resolveFinished = r));
    socket.on('message', (data) => this.handleMessage(data));
    socket.on('close', () => {
      this.closed = true;
      if (!this.stopped && !this.errored) this.emit('error', { code: 'network', message: 'Kết nối Soniox bị đóng' });
      this.resolveFinished();
    });
    socket.on('error', (err) => {
      if (!this.stopped)
        this.emit('error', { code: 'network', message: err instanceof Error ? err.message : 'Lỗi kết nối' });
    });
  }

  open(config: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket.on('open', () => {
        this.socket.send(JSON.stringify(config));
        resolve();
      });
      this.socket.on('error', (err) => reject(err instanceof Error ? err : new Error('Không kết nối được Soniox')));
    });
  }

  write(pcm: Int16Array): void {
    if (this.stopped) throw new Error('Phiên STT đã dừng');
    if (this.closed) return;
    this.socket.send(new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength).slice());
  }

  async stop(timeoutMs = 8000): Promise<void> {
    if (this.stopped) return;
    this.stopped = true;
    if (!this.closed) {
      this.socket.send('');
      await Promise.race([this.finished, new Promise((r) => setTimeout(r, timeoutMs))]);
    }
    this.segmenter.flush();
    if (!this.closed) this.socket.close();
  }

  onEvent(listener: (e: SttEvent) => void): () => void {
    return this.on('event', listener);
  }

  onError(listener: (e: SttError) => void): () => void {
    return this.on('error', listener);
  }

  private handleMessage(data: unknown): void {
    let msg: SonioxMessage;
    try {
      msg = JSON.parse(String(data)) as SonioxMessage;
    } catch {
      return;
    }
    if (typeof msg.error_code === 'number') {
      this.errored = true;
      this.emit('error', mapSonioxError(msg.error_code, msg.error_type ?? '', msg.error_message ?? ''));
      return;
    }
    if (Array.isArray(msg.tokens) && msg.tokens.length > 0) this.segmenter.push(msg.tokens);
    if (msg.finished) this.resolveFinished();
  }
}
