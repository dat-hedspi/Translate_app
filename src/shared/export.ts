/** C14: xuất cuộc họp ra Word (FR-EXP-001..007). */
export interface ExportOptions {
  memo: boolean;
  transcript: boolean;
}

export type ExportResult =
  | { ok: true; fileName: string }
  | { ok: false; reason: 'not-ended' | 'no-memo' | 'nothing' | 'canceled' | 'write-failed' | 'not-found' };
