import type { MeetingLanguage } from '@shared/meeting';

const BY_ATTR: Record<string, MeetingLanguage> = { ja: 'ja-JP', en: 'en-US', vi: 'vi-VN' };

/**
 * FR-GLO-013: ngôn ngữ của đoạn đã bôi đen. Ưu tiên thuộc tính `lang` gần nhất (câu gốc có `lang`),
 * không có thì đoán theo chữ: có chữ Nhật → ja, có dấu tiếng Việt → vi, còn lại → en.
 */
export function selectionLanguage(text: string, anchor: Node | null): MeetingLanguage {
  const el = anchor instanceof Element ? anchor : (anchor?.parentElement ?? null);
  const attr = el?.closest('[lang]')?.getAttribute('lang')?.split('-')[0]?.toLowerCase();
  if (attr && attr in BY_ATTR && el?.closest('[lang]') !== document.documentElement) return BY_ATTR[attr] ?? 'en-US';
  if (/[぀-ヿ㐀-鿿]/u.test(text)) return 'ja-JP';
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/iu.test(text)) return 'vi-VN';
  return 'en-US';
}
