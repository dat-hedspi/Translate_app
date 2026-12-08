/**
 * M-CCRUNNER (ADR-004, C19): gọi CLI Claude Code đã đăng nhập sẵn trên máy, chế độ không tương tác.
 * App không dùng Claude API, không đọc / lưu token của gói Claude.
 *
 * Cờ lấy từ `claude --help` bản 2.1.333 và https://code.claude.com/docs/en/headless (đọc 2026-12-08):
 * - `-p --output-format json`: in một đối tượng JSON; `--json-schema` đặt kết quả hợp lệ ở `structured_output`,
 *   không có trường này nghĩa là không có kết quả hợp lệ.
 * - `--tools ""`: tắt mọi công cụ (không đọc/ghi file, không chạy lệnh).
 * - `--strict-mcp-config` (không nạp MCP), `--disable-slash-commands`, `--no-session-persistence`.
 * - `--setting-sources project` và chạy trong thư mục tạm rỗng: không nạp hook / cài đặt của người dùng.
 *   Không dùng `--bare` vì chế độ đó không đọc đăng nhập OAuth của gói Claude.
 * - Lỗi trong lượt chạy (chưa đăng nhập, hết hạn mức) được in ở `result`, mã thoát khác 0.
 * Mỗi lượt gọi `-p` riêng (phương án dự phòng trong ADR-004 thay cho phiên chạy liên tục).
 * Không ghi prompt hay kết quả vào log (nội dung cuộc họp).
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { claudeSearchPath } from '../setup/claude-code-status';

export type ClaudeErrorCode = 'not-installed' | 'not-logged-in' | 'quota' | 'timeout' | 'bad-output' | 'error';

export interface ClaudeRequest<T> {
  /** Chỉ dẫn cố định (không chứa dữ liệu người dùng). */
  system: string;
  /** Dữ liệu của lượt này, gửi qua stdin. */
  prompt: string;
  schema: z.ZodType<T>;
  timeoutMs?: number;
}

export type ClaudeResult<T> = { ok: true; data: T } | { ok: false; code: ClaudeErrorCode };

export interface ClaudeCodeRunner {
  run<T>(req: ClaudeRequest<T>): Promise<ClaudeResult<T>>;
}

export interface SpawnResult {
  exitCode: number | null;
  stdout: string;
  timedOut: boolean;
}

/** Ném lỗi có `code: 'ENOENT'` khi không tìm thấy lệnh. */
export type SpawnFn = (
  command: string,
  args: string[],
  opts: { cwd: string; input: string; timeoutMs: number; shell: boolean },
) => Promise<SpawnResult>;

const DEFAULT_TIMEOUT_MS = 90_000;
const MAX_STDOUT = 4 * 1024 * 1024;

const AUTH = /not logged in|login expired|please run \/login|invalid api key|\b401\b|authenticat/i;
const QUOTA = /hit your .*limit|usage limit|rate.?limit|\b429\b|limiting requests|quota|billing/i;

export function classifyFailure(text: string): ClaudeErrorCode {
  if (AUTH.test(text)) return 'not-logged-in';
  if (QUOTA.test(text)) return 'quota';
  return 'error';
}

/** Claude Code từ chối khóa `$schema` (draft 2020-12) do zod thêm vào: bỏ đi, phần còn lại giữ nguyên. */
export function toCliSchema(schema: z.ZodType): Record<string, unknown> {
  const json = { ...(z.toJSONSchema(schema) as Record<string, unknown>) };
  delete json['$schema'];
  return json;
}

/**
 * `exe`: bản cài gốc, chạy không qua shell nên truyền được system prompt và JSON schema.
 * `cmd`: bản npm cũ trên Windows (`claude.cmd`) phải chạy qua shell; chỉ truyền cờ cố định, chỉ dẫn gộp vào stdin.
 */
export function buildArgs(req: ClaudeRequest<unknown>, mode: 'exe' | 'cmd', model: string | null): string[] {
  const args = [
    '-p',
    '--output-format',
    'json',
    '--no-session-persistence',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--setting-sources',
    'project',
  ];
  if (mode === 'exe') {
    args.push('--tools', '', '--system-prompt', req.system);
    args.push('--json-schema', JSON.stringify(toCliSchema(req.schema)));
  } else {
    args.push('--disallowedTools', '*');
  }
  if (model) args.push('--model', model);
  return args;
}

/** Lấy khối JSON đầu tiên trong văn bản (khi không có `structured_output`). */
function extractJson(text: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const body = (fenced?.[1] ?? text).trim();
  const start = body.search(/[[{]/);
  if (start < 0) return undefined;
  try {
    return JSON.parse(body.slice(start));
  } catch {
    return undefined;
  }
}

export function parseOutput<T>(out: SpawnResult, schema: z.ZodType<T>): ClaudeResult<T> {
  if (out.timedOut) return { ok: false, code: 'timeout' };
  let obj: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(out.stdout.trim());
    if (parsed && typeof parsed === 'object') obj = parsed as Record<string, unknown>;
  } catch {
    obj = null;
  }
  if (!obj) return { ok: false, code: out.exitCode === 0 ? 'bad-output' : classifyFailure(out.stdout) };
  const resultText = typeof obj['result'] === 'string' ? obj['result'] : '';
  if (obj['is_error'] === true || (out.exitCode !== null && out.exitCode !== 0)) {
    return { ok: false, code: classifyFailure(resultText || out.stdout) };
  }
  const candidate = 'structured_output' in obj ? obj['structured_output'] : extractJson(resultText);
  const valid = schema.safeParse(candidate);
  return valid.success ? { ok: true, data: valid.data } : { ok: false, code: 'bad-output' };
}

function isNotFound(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: unknown }).code === 'ENOENT';
}

export interface CliRunnerDeps {
  spawn: SpawnFn;
  platform: NodeJS.Platform;
  /** null = model mặc định của Claude Code. */
  model: string | null;
  makeTempDir(): Promise<string>;
  removeDir(dir: string): Promise<void>;
}

export class CliClaudeCodeRunner implements ClaudeCodeRunner {
  constructor(private readonly deps: CliRunnerDeps) {}

  async run<T>(req: ClaudeRequest<T>): Promise<ClaudeResult<T>> {
    const cwd = await this.deps.makeTempDir();
    const timeoutMs = req.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    try {
      let out: SpawnResult;
      try {
        out = await this.deps.spawn('claude', buildArgs(req, 'exe', this.deps.model), {
          cwd,
          input: req.prompt,
          timeoutMs,
          shell: false,
        });
      } catch (e) {
        if (!isNotFound(e)) return { ok: false, code: 'error' };
        if (this.deps.platform !== 'win32') return { ok: false, code: 'not-installed' };
        try {
          out = await this.deps.spawn('claude.cmd', buildArgs(req, 'cmd', this.deps.model), {
            cwd,
            input: `${req.system}\n\n${req.prompt}`,
            timeoutMs,
            shell: true,
          });
        } catch (e2) {
          return { ok: false, code: isNotFound(e2) ? 'not-installed' : 'error' };
        }
      }
      return parseOutput(out, req.schema);
    } finally {
      await this.deps.removeDir(cwd).catch(() => undefined);
    }
  }
}

/** Chạy tiến trình thật: stdin là dữ liệu, giới hạn stdout, quá giờ thì dừng. */
export const nodeSpawn: SpawnFn = (command, args, opts) =>
  new Promise<SpawnResult>((resolve, reject) => {
    const env = { ...process.env, PATH: claudeSearchPath(process.env, process.platform, homedir()) };
    const child = spawn(command, args, { cwd: opts.cwd, env, shell: opts.shell, windowsHide: true });
    let stdout = '';
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, opts.timeoutMs);
    child.stdout.on('data', (d: Buffer) => {
      if (stdout.length < MAX_STDOUT) stdout += d.toString('utf8');
    });
    child.stderr.resume(); // không đọc, không log
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, stdout, timedOut });
    });
    child.stdin.on('error', () => undefined);
    child.stdin.end(opts.input);
  });

export function createCliRunner(model: string | null = null): CliClaudeCodeRunner {
  return new CliClaudeCodeRunner({
    spawn: nodeSpawn,
    platform: process.platform,
    model,
    makeTempDir: () => mkdtemp(join(tmpdir(), 'translate-app-claude-')),
    removeDir: (dir) => rm(dir, { recursive: true, force: true }),
  });
}

/** Bản giả cho test (CLAUDE.md): trả lời theo hàm định sẵn, có thể chậm. */
export class FakeClaudeCodeRunner implements ClaudeCodeRunner {
  calls: { system: string; prompt: string }[] = [];

  constructor(
    private readonly respond: (prompt: string, call: number) => unknown | ClaudeErrorCode,
    private readonly delayMs = 0,
  ) {}

  async run<T>(req: ClaudeRequest<T>): Promise<ClaudeResult<T>> {
    this.calls.push({ system: req.system, prompt: req.prompt });
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    const answer = this.respond(req.prompt, this.calls.length);
    if (typeof answer === 'string') return { ok: false, code: answer as ClaudeErrorCode };
    const valid = req.schema.safeParse(answer);
    return valid.success ? { ok: true, data: valid.data } : { ok: false, code: 'bad-output' };
  }
}
