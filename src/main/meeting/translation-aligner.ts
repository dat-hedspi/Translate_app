/**
 * Ghép bản dịch Soniox vào từng câu (FR-TRN-005, 006). QUY TẮC TẠM của C07, kiểm lại ở C03 bằng dữ liệu thật.
 *
 * Theo docs.soniox.com (đọc 2026-12-08): token dịch đến sau lời gốc, nối tiếp từng đoạn, không gióng 1-1,
 * không có dấu hết câu cho bản dịch, không có mốc thời gian. Vì vậy:
 * 1. Câu chốt nào sẽ được dịch thì vào hàng đợi theo thứ tự chốt.
 * 2. Bản dịch đã chốt dồn vào câu đứng đầu hàng đợi.
 * 3. Câu đầu hàng xong khi bản dịch có đủ số dấu kết câu bằng lời gốc (tối thiểu 1); phần chữ còn dư
 *    chuyển sang câu kế tiếp.
 * 4. Chống kẹt: hàng đợi dài quá `maxLag` thì chốt câu đầu với phần đã có.
 * 5. Kết thúc phiên (`flush`): chốt hết; câu chưa có chữ nào thì báo `null` (chưa dịch được, FR-TRN-011).
 * Bản dịch tạm (FR-TRN-006) hiện ở câu đầu hàng.
 */
const TERMINATOR = /[.!?。！？…]+["'”’」』)）\]]*/g;

export function countTerminators(text: string): number {
  return text.match(TERMINATOR)?.length ?? 0;
}

/** Cắt `text` ngay sau dấu kết câu thứ `n`. */
function splitAfter(text: string, n: number): [string, string] {
  let seen = 0;
  for (const m of text.matchAll(TERMINATOR)) {
    seen++;
    if (seen === n) {
      const end = (m.index ?? 0) + m[0].length;
      return [text.slice(0, end), text.slice(end)];
    }
  }
  return [text, ''];
}

interface Waiting {
  key: number;
  expected: number;
  text: string;
}

export type AlignedTranslation = (key: number, translation: string | null, final: boolean) => void;

export class TranslationAligner {
  private queue: Waiting[] = [];
  /** Bản dịch đến khi chưa có câu nào chờ (lệch nhịp): gắn vào câu kế tiếp. */
  private orphan = '';

  constructor(
    private readonly emit: AlignedTranslation,
    private readonly maxLag = 3,
  ) {}

  /** Câu đã chốt và sẽ có bản dịch. */
  enqueue(key: number, originalText: string): void {
    this.queue.push({ key, expected: Math.max(1, countTerminators(originalText)), text: this.orphan });
    this.orphan = '';
    while (this.queue.length > this.maxLag) this.completeHead(true);
    this.settle();
  }

  pushTranslation(finalText: string, pendingText: string): void {
    if (finalText) {
      const head = this.queue[0];
      if (head) head.text += finalText;
      else this.orphan += finalText;
      this.settle();
    }
    const head = this.queue[0];
    if (head && (finalText || pendingText)) {
      const preview = (head.text + pendingText).trim();
      if (preview) this.emit(head.key, preview, false);
    }
  }

  flush(): void {
    while (this.queue.length > 0) this.completeHead(true);
    this.orphan = '';
  }

  /** Số câu đang chờ bản dịch (cho test và trạng thái). */
  get waiting(): number {
    return this.queue.length;
  }

  private settle(): void {
    for (;;) {
      const head = this.queue[0];
      if (!head || countTerminators(head.text) < head.expected) return;
      const [mine, rest] = splitAfter(head.text, head.expected);
      head.text = mine;
      this.completeHead(false);
      const next = this.queue[0];
      if (next) next.text = rest + next.text;
      else this.orphan = rest;
    }
  }

  private completeHead(forced: boolean): void {
    const head = this.queue.shift();
    if (!head) return;
    const text = head.text.trim();
    this.emit(head.key, text === '' && forced ? null : text, true);
  }
}
