import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  buildArgs,
  classifyFailure,
  CliClaudeCodeRunner,
  parseOutput,
  type SpawnFn,
  type SpawnResult,
} from '../../src/main/claude/claude-code-runner';

const schema = z.object({ results: z.array(z.object({ id: z.number() })) });
const req = { system: 'SYS', prompt: '{"items":[]}', schema };
const out = (stdout: unknown, exitCode: number | null = 0, timedOut = false): SpawnResult => ({
  exitCode,
  stdout: typeof stdout === 'string' ? stdout : JSON.stringify(stdout),
  timedOut,
});

describe('C19: ClaudeCodeRunner', () => {
  it('cờ dòng lệnh: không công cụ, không MCP, không lưu phiên, không nạp cài đặt người dùng, JSON schema', () => {
    const args = buildArgs(req, 'exe', null);
    expect(args.slice(0, 3)).toEqual(['-p', '--output-format', 'json']);
    expect(args).toContain('--no-session-persistence');
    expect(args).toContain('--strict-mcp-config');
    expect(args).toContain('--disable-slash-commands');
    expect(args[args.indexOf('--setting-sources') + 1]).toBe('project');
    expect(args[args.indexOf('--tools') + 1]).toBe('');
    expect(args[args.indexOf('--system-prompt') + 1]).toBe('SYS');
    const jsonSchema = JSON.parse(args[args.indexOf('--json-schema') + 1] ?? '') as Record<string, unknown>;
    expect(jsonSchema).toMatchObject({ type: 'object' });
    expect(jsonSchema).not.toHaveProperty('$schema'); // claude 2.1.333 báo "not a valid JSON Schema" nếu có
    expect(args).not.toContain('--bare'); // --bare không đọc đăng nhập OAuth của gói Claude
    expect(args).not.toContain('--model');
    expect(buildArgs(req, 'exe', 'sonnet').slice(-2)).toEqual(['--model', 'sonnet']);
    const cmd = buildArgs(req, 'cmd', null);
    expect(cmd).not.toContain('--system-prompt');
    expect(cmd[cmd.indexOf('--disallowedTools') + 1]).toBe('*');
  });

  it('đọc kết quả ở structured_output, kiểm tra bằng zod', () => {
    expect(parseOutput(out({ structured_output: { results: [{ id: 1 }] }, result: '' }), schema)).toEqual({
      ok: true,
      data: { results: [{ id: 1 }] },
    });
    expect(parseOutput(out({ structured_output: { results: [{ id: 'x' }] } }), schema)).toEqual({
      ok: false,
      code: 'bad-output',
    });
    // Không có structured_output: thử JSON trong `result`.
    expect(parseOutput(out({ result: '```json\n{"results":[{"id":2}]}\n```' }), schema)).toMatchObject({ ok: true });
    expect(parseOutput(out({ result: 'Xin lỗi' }), schema)).toEqual({ ok: false, code: 'bad-output' });
    expect(parseOutput(out('không phải JSON'), schema)).toEqual({ ok: false, code: 'bad-output' });
  });

  it('phân loại lỗi: chưa đăng nhập, hết hạn mức, quá giờ', () => {
    expect(parseOutput(out({ is_error: true, result: 'Not logged in · Please run /login' }, 1), schema)).toEqual({
      ok: false,
      code: 'not-logged-in',
    });
    expect(parseOutput(out({ is_error: true, result: "You've hit your session limit" }, 1), schema)).toEqual({
      ok: false,
      code: 'quota',
    });
    expect(parseOutput(out('', null, true), schema)).toEqual({ ok: false, code: 'timeout' });
    expect(classifyFailure('Request rejected (429)')).toBe('quota');
    expect(classifyFailure('API Error: 401 Invalid authentication credentials')).toBe('not-logged-in');
    expect(classifyFailure('something else')).toBe('error');
  });

  function runnerWith(spawn: SpawnFn, platform: NodeJS.Platform = 'linux') {
    const dirs: string[] = [];
    const removed: string[] = [];
    const runner = new CliClaudeCodeRunner({
      spawn,
      platform,
      model: null,
      makeTempDir: async () => {
        dirs.push(`/tmp/x${dirs.length}`);
        return dirs.at(-1) ?? '';
      },
      removeDir: async (d) => {
        removed.push(d);
      },
    });
    return { runner, dirs, removed };
  }

  it('chạy trong thư mục tạm rỗng, dữ liệu qua stdin, xong thì xóa thư mục', async () => {
    const seen: { cwd: string; input: string; shell: boolean }[] = [];
    const { runner, dirs, removed } = runnerWith(async (_c, _a, opts) => {
      seen.push({ cwd: opts.cwd, input: opts.input, shell: opts.shell });
      return out({ structured_output: { results: [] } });
    });
    expect(await runner.run(req)).toEqual({ ok: true, data: { results: [] } });
    expect(seen).toEqual([{ cwd: dirs[0], input: '{"items":[]}', shell: false }]);
    expect(removed).toEqual(dirs);
  });

  it('không tìm thấy lệnh → chưa cài; Windows thử claude.cmd qua shell', async () => {
    const enoent = async () => {
      throw Object.assign(new Error('x'), { code: 'ENOENT' });
    };
    expect(await runnerWith(enoent).runner.run(req)).toEqual({ ok: false, code: 'not-installed' });
    const cmds: string[] = [];
    const win = runnerWith(async (c, _a, opts) => {
      cmds.push(c);
      if (c === 'claude') return enoent();
      expect(opts.shell).toBe(true);
      expect(opts.input.startsWith('SYS')).toBe(true);
      return out({ structured_output: { results: [] } });
    }, 'win32');
    expect(await win.runner.run(req)).toMatchObject({ ok: true });
    expect(cmds).toEqual(['claude', 'claude.cmd']);
  });
});
