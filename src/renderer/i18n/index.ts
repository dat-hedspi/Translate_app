/**
 * FR-SYS-008: mọi chuỗi giao diện lấy từ vi.json qua hàm t().
 * Khóa có kiểu nên gõ sai khóa sẽ lỗi lúc typecheck.
 */
import vi from './vi.json';

type Messages = typeof vi;

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type MessageKey = Leaves<Messages>;

export function t(key: MessageKey): string {
  let node: unknown = vi;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null || !(part in node)) {
      return key;
    }
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : key;
}
