import { describe, expect, it } from 'vitest';
import { t } from '../../src/renderer/i18n';
import vi from '../../src/renderer/i18n/vi.json';

function collectStrings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node === 'object' && node !== null) return Object.values(node).flatMap(collectStrings);
  return [];
}

describe('i18n tiếng Việt', () => {
  it('FR-SYS-008: t() trả về chuỗi tiếng Việt cho tiêu đề app', () => {
    expect(t('app.title')).toBe('Dịch họp realtime');
  });

  it('FR-SYS-008: mọi chuỗi trong vi.json đều không rỗng', () => {
    const strings = collectStrings(vi);
    expect(strings.length).toBeGreaterThan(0);
    for (const s of strings) expect(s.trim()).not.toBe('');
  });
});

describe('i18n tham số', () => {
  it('thay {percent} trong chuỗi', () => {
    expect(t('audio.monitorLow', { percent: 8 })).toContain('8%');
  });
});
