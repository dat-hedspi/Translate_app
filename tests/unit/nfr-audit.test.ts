import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import vi from '../../src/renderer/i18n/vi.json';

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p, ext) : ext.test(name) ? [p] : [];
  });
}

const ROOT = join(__dirname, '../..');

describe('C17: rà soát phi chức năng', () => {
  it('NFR-OBS-001: main chỉ ghi log qua logEvent (mã cố định), không console / stdout / stderr ở chỗ khác', () => {
    const offenders: string[] = [];
    for (const f of files(join(ROOT, 'src/main'), /\.ts$/)) {
      const src = readFileSync(f, 'utf8');
      const rel = f.slice(ROOT.length + 1).replace(/\\/g, '/'); // Windows dùng dấu \\
      if (/\bconsole\.(log|info|warn|error|debug)\(/.test(src)) offenders.push(`${rel}: console`);
      if (rel !== 'src/main/log.ts' && /process\.(stdout|stderr)\.write\(/.test(src)) offenders.push(`${rel}: stdio`);
      for (const m of src.matchAll(/logEvent\(\s*'(?:warn|error)',\s*([^)]*)\)/g)) {
        const arg = (m[1] ?? '').trim();
        // Chỉ chuỗi cố định hoặc template "storage:${mã lỗi}" (kiểu LogCode chặn lúc biên dịch).
        if (!/^'[a-z:-]+'$/.test(arg) && !/^`storage:\$\{/.test(arg)) offenders.push(`${rel}: logEvent(${arg})`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('NFR-OBS-001: electron-updater không ghi log', () => {
    expect(readFileSync(join(ROOT, 'src/main/index.ts'), 'utf8')).toContain('autoUpdater.logger = null');
  });

  it('FR-SYS-008, NFR-USE-001: chữ giao diện nằm trong vi.json, không có chữ cứng trong JSX', () => {
    const offenders: string[] = [];
    for (const f of files(join(ROOT, 'src/renderer'), /\.tsx$/)) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/>\s*([^<>{}\n]*[A-Za-zÀ-ỹ][^<>{}\n]*)\s*</g)) {
        const text = (m[1] ?? '').trim();
        // Bỏ qua đoạn mã TS lọt vào giữa hai thẻ (ternary, điều kiện, kiểu generic).
        const code = /[=|&?():;]/.test(text) || ['Promise', 'Record', 'Array', 'Set', 'Map', 'Partial'].includes(text);
        if (text && !code && !/^[\s·•→–-]*$/.test(text)) offenders.push(`${f.slice(ROOT.length + 1)}: ${text}`);
      }
      for (const m of src.matchAll(/(?:aria-label|title|placeholder)="([^"]*[A-Za-zÀ-ỹ][^"]*)"/g)) {
        offenders.push(`${f.slice(ROOT.length + 1)}: ${m[1] ?? ''}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('vi.json không có chuỗi rỗng', () => {
    const empty: string[] = [];
    const walk = (o: unknown, path: string) => {
      if (typeof o === 'string') {
        if (!o.trim()) empty.push(path);
      } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
    };
    walk(vi, 'vi');
    expect(empty).toEqual([]);
  });
});
