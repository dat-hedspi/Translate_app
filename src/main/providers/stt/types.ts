/**
 * ADR-003: nhận dạng giọng nói qua adapter. Phần còn lại của app chỉ biết interface này,
 * nên đổi nhà cung cấp (Azure → Soniox / Deepgram) không phải sửa session, UI hay CSDL.
 */

/** Ngôn ngữ hỗ trợ (B2). Dùng mã locale BCP-47 vì các nhà cung cấp đều nhận dạng này. */
export const STT_LANGUAGES = ['vi-VN', 'en-US', 'ja-JP'] as const;
export type SttLanguage = (typeof STT_LANGUAGES)[number];

/** Dịch ngay trong luồng nhận dạng (nhà cung cấp hỗ trợ, vd Soniox). Không đặt = chỉ nhận dạng. */
export type SttTranslationConfig =
  { type: 'two_way'; languageA: SttLanguage; languageB: SttLanguage } | { type: 'one_way'; target: SttLanguage };

export interface SttStartOptions {
  /** Ứng viên để nhận diện ngôn ngữ liên tục (FR-TRN-009). Thường là [nguồn, đích]. */
  languages: SttLanguage[];
  /** Từ trong từ điển để tăng độ chính xác (FR-TRN-008, dùng ở C10). */
  phraseList: string[];
  translation?: SttTranslationConfig;
  /** C10 (FR-GLO-003, NFR-ACC-005): cách dịch cố định của thuật ngữ, theo đúng chiều nguồn → đích. */
  translationTerms?: { source: string; target: string }[];
}

/** Lời gốc của một câu. */
export interface SttSegmentEvent {
  /** partial: văn bản tạm (FR-TRN-002); final: câu đã chốt có dấu câu (FR-TRN-003, 004). */
  type: 'partial' | 'final';
  /** Giống nhau giữa các partial và final của cùng một câu. */
  segmentId: string;
  text: string;
  /** Ngôn ngữ nhận diện được; null nếu nhà cung cấp không trả. */
  lang: string | null;
  /** Mã người nói của nhà cung cấp; null = không xác định (FR-SPK-005). */
  speaker: string | null;
  /** 0..1, chỉ có ở final nếu nhà cung cấp trả (FR-TRN-013). */
  confidence: number | null;
  /** Giây, tính từ đầu phiên theo thời gian âm thanh. */
  tStart: number;
  tEnd: number;
}

/**
 * Bản dịch do nhà cung cấp trả trong cùng luồng. Theo tài liệu Soniox, token dịch đến sau lời gốc
 * "chunk by chunk", không gióng 1-1 với lời gốc và không có dấu hiệu hết câu; việc ghép bản dịch
 * vào từng câu làm ở C03 dựa trên dữ liệu chạy thật.
 */
export interface SttTranslationEvent {
  type: 'translation';
  /** Phần bản dịch vừa được chốt (nối tiếp phần trước). */
  finalText: string;
  /** Phần bản dịch tạm hiện tại (thay thế phần tạm trước). */
  pendingText: string;
  lang: string | null;
}

export type SttEvent = SttSegmentEvent | SttTranslationEvent;

export type SttErrorCode = 'auth' | 'quota' | 'network' | 'unknown';

export interface SttError {
  code: SttErrorCode;
  /** Thông báo kỹ thuật, không chứa nội dung cuộc họp hay key. */
  message: string;
}

export interface SttSession {
  /** Đẩy khung PCM 16 kHz mono Int16. */
  write(pcm: Int16Array): void;
  /** Dừng, chờ nhà cung cấp trả nốt câu cuối. */
  stop(): Promise<void>;
  onEvent(listener: (e: SttEvent) => void): () => void;
  onError(listener: (e: SttError) => void): () => void;
}

export interface SttProvider {
  readonly name: string;
  start(options: SttStartOptions): Promise<SttSession>;
}
