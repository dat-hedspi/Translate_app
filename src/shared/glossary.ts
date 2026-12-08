/** C10: từ điển thuật ngữ (FR-GLO-001..013), dùng chung main / renderer. */
import type { MeetingLanguage } from './meeting';

export interface GlossaryInfo {
  id: number;
  name: string;
  termCount: number;
}

export interface TermView {
  id: number;
  glossaryId: number;
  src: string;
  srcLang: MeetingLanguage;
  vi: string | null;
  en: string | null;
  ja: string | null;
}

export interface TermInputView {
  src: string;
  srcLang: MeetingLanguage;
  vi: string;
  en: string;
  ja: string;
}

export type GlossaryResult =
  { ok: true; glossary: GlossaryInfo } | { ok: false; reason: 'empty' | 'duplicate' | 'not-found' };
export type TermResult = { ok: true; term: TermView } | { ok: false; reason: 'invalid' | 'duplicate' | 'not-found' };

/** Lý do một dòng Excel bị bỏ qua (FR-GLO-011). */
export type ImportRowError = 'missing-src' | 'bad-lang' | 'missing-translation' | 'duplicate';

export type ImportResult =
  | { ok: true; added: number; errors: { row: number; reason: ImportRowError }[] }
  | { ok: false; reason: 'bad-template' | 'unreadable' | 'canceled' | 'not-found' };

export type FileResult =
  { ok: true; fileName: string } | { ok: false; reason: 'canceled' | 'write-failed' | 'not-found' };
