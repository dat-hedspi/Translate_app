/**
 * FR-CFG-007: Claude Code đã cài và đã đăng nhập chưa.
 * Lệnh theo code.claude.com/docs/en/cli-reference (đọc ngày 2026-12-07):
 * - `claude --version` in phiên bản;
 * - `claude auth status` in JSON trạng thái đăng nhập, thoát mã 0 khi đã đăng nhập, 1 khi chưa.
 * JSON đó có cả email, tổ chức: chỉ đọc `loggedIn`, phần còn lại bỏ ngay, không lưu, không log.
 * App không đọc token của gói Claude (CLAUDE.md). C19 dùng lại `findClaudeCommand` cho ClaudeCodeRunner.
 */
import { execFile } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { posix, win32 } from 'node:path';
import { z } from 'zod';
import type { ClaudeCodeStatus } from '@shared/setup';

export interface CommandResult {
  exitCode: number;
  stdout: string;
}

/** Ném lỗi có `code === 'ENOENT'` khi không tìm thấy lệnh. */
export type CommandRunner = (command: string, args: string[]) => Promise<CommandResult>;

const authStatusSchema = z.object({ loggedIn: z.boolean() });

const VERSION_RE = /(\d+\.\d+\.\d+)/;

const isNotFound = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 'ENOENT';

export async function checkClaudeCode(run: CommandRunner): Promise<ClaudeCodeStatus> {
  let version: string | null;
  try {
    const v = await run('claude', ['--version']);
    if (v.exitCode !== 0) return { state: 'error', version: null };
    version = VERSION_RE.exec(v.stdout)?.[1] ?? null;
  } catch (e) {
    return { state: isNotFound(e) ? 'not-installed' : 'error', version: null };
  }

  let auth: CommandResult;
  try {
    auth = await run('claude', ['auth', 'status']);
  } catch {
    return { state: 'error', version };
  }
  let loggedIn: boolean | null = null;
  try {
    const parsed = authStatusSchema.safeParse(JSON.parse(auth.stdout));
    if (parsed.success) loggedIn = parsed.data.loggedIn;
  } catch {
    // Không phải JSON (bản Claude Code cũ chưa có `auth status`).
  }
  if (auth.exitCode === 0 && loggedIn !== false) return { state: 'ready', version };
  if (auth.exitCode === 1 && loggedIn === false) return { state: 'not-logged-in', version };
  return { state: 'error', version };
}

/**
 * App mở từ menu/Dock không thừa hưởng PATH của shell (nhất là macOS), nên thêm các thư mục
 * mà bộ cài Claude Code thường dùng.
 */
export function claudeSearchPath(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, home: string): string {
  // Dùng quy tắc đường dẫn của hệ điều hành đích (dấu phân cách PATH, dấu thư mục), không phải của máy đang chạy.
  const p = platform === 'win32' ? win32 : posix;
  const extra =
    platform === 'win32'
      ? [p.join(home, '.local', 'bin'), p.join(env['APPDATA'] ?? p.join(home, 'AppData', 'Roaming'), 'npm')]
      : [p.join(home, '.local', 'bin'), p.join(home, '.claude', 'local'), '/usr/local/bin', '/opt/homebrew/bin'];
  const current = (env['PATH'] ?? env['Path'] ?? '').split(p.delimiter).filter(Boolean);
  return [...current, ...extra.filter((d) => !current.includes(d))].join(p.delimiter);
}

/** Chạy lệnh thật: thư mục tạm, không shell (trừ `claude.cmd` của npm trên Windows), có timeout. */
export function createCommandRunner(timeoutMs = 15_000): CommandRunner {
  const env = { ...process.env, PATH: claudeSearchPath(process.env, process.platform, homedir()) };
  const exec = (command: string, args: string[], shell: boolean) =>
    new Promise<CommandResult>((resolve, reject) => {
      execFile(
        command,
        args,
        { cwd: tmpdir(), env, timeout: timeoutMs, windowsHide: true, shell, maxBuffer: 1024 * 1024 },
        (err, stdout) => {
          if (err && isNotFound(err)) {
            reject(err);
            return;
          }
          const code = err && typeof err.code === 'number' ? err.code : err ? -1 : 0;
          resolve({ exitCode: code, stdout: String(stdout) });
        },
      );
    });
  return async (command, args) => {
    try {
      return await exec(command, args, false);
    } catch (e) {
      // Bản cài qua npm trên Windows là `claude.cmd`, phải chạy qua shell. Tham số cố định, không có dữ liệu người dùng.
      if (process.platform === 'win32' && isNotFound(e)) return exec(`${command}.cmd`, args, true);
      throw e;
    }
  };
}

/** Bản giả cho E2E: `TRANSLATE_APP_FAKE_CLAUDE=ready|missing|logged-out`. */
export function fakeCommandRunner(mode: 'ready' | 'missing' | 'logged-out'): CommandRunner {
  return (_command, args) => {
    if (mode === 'missing') return Promise.reject(Object.assign(new Error('not found'), { code: 'ENOENT' }));
    if (args[0] === '--version') return Promise.resolve({ exitCode: 0, stdout: '2.1.333 (Claude Code)\n' });
    const loggedIn = mode === 'ready';
    return Promise.resolve({ exitCode: loggedIn ? 0 : 1, stdout: JSON.stringify({ loggedIn }) });
  };
}
