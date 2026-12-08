/**
 * Kịch bản FakeStt 20 câu cho AT-C07 (dùng chung cho unit và E2E). Không phải dữ liệu họp thật.
 * Cuộc họp Nhật → Việt:
 * - câu 4, 9, 14, 19 nói tiếng Việt (ngôn ngữ đích): Soniox vẫn dịch ngược nhưng app đánh "Không dịch";
 * - câu 7, 17 nói tiếng Anh (ngôn ngữ thứ ba): "Không dịch";
 * - câu 11 có độ tin cậy thấp; câu 13 không rõ người nói.
 */
export interface ScriptSentence {
  n: number;
  lang: 'ja-JP' | 'vi-VN' | 'en-US';
  text: string;
  speaker: string | null;
  confidence: number;
  /** Bản dịch Soniox trả (null với ngôn ngữ thứ ba). */
  translation: string | null;
}

export const STEP_SECONDS = 0.2;

export function meetingSentences(count = 20): ScriptSentence[] {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const lang = n % 5 === 4 ? 'vi-VN' : n === 7 || n === 17 ? 'en-US' : 'ja-JP';
    const text = lang === 'ja-JP' ? `文${n}です。` : lang === 'vi-VN' ? `Câu nói ${n}.` : `Sentence ${n}.`;
    return {
      n,
      lang,
      text,
      speaker: n === 13 ? null : n % 2 === 1 ? '1' : '2',
      confidence: n === 11 ? 0.4 : 0.95,
      translation: lang === 'ja-JP' ? `Câu dịch ${n}.` : lang === 'vi-VN' ? `訳${n}。` : null,
    };
  });
}

/** `step`: giây giữa hai câu; các mốc trong một câu tỉ lệ theo `step` để bản dịch luôn về trước câu kế tiếp. */
export function meetingScript(count = 20, step = STEP_SECONDS): { events: Record<string, unknown>[] } {
  const events: Record<string, unknown>[] = [];
  for (const s of meetingSentences(count)) {
    const t = (s.n - 1) * step + step / 4;
    const end = t + step / 2;
    const common = { segmentId: `s${s.n}`, lang: s.lang, speaker: s.speaker, tStart: t, tEnd: end };
    events.push({ ...common, at: t, type: 'partial', text: s.text.slice(0, 2), confidence: null });
    events.push({ ...common, at: end, type: 'final', text: s.text, confidence: s.confidence });
    if (s.translation) {
      const draft = { type: 'translation', finalText: '', pendingText: s.translation.slice(0, 3), lang: null };
      events.push({ ...draft, at: end + step / 10 });
      events.push({ at: end + step / 4, type: 'translation', finalText: s.translation, pendingText: '', lang: null });
    }
  }
  return { events };
}
