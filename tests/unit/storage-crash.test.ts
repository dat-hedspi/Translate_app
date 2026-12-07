import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createRepositories } from '../../src/main/storage';
import { openEncryptedDatabase } from '../../src/main/storage/database';

const ROOT = join(__dirname, '../..');
let dir = '';
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('AT-C04 / NFR-REL-001: tắt đột ngột giữa lúc ghi', () => {
  it('kill -9 tiến trình đang ghi → mở lại được, mất tối đa 1 câu so với số câu đã báo ghi xong', async () => {
    dir = mkdtempSync(join(tmpdir(), 'ta-crash-'));
    const file = join(dir, 'app.db');
    const key = randomBytes(32);
    const setup = openEncryptedDatabase(file, key);
    const meetingId = createRepositories(setup).meetings.create({
      name: 'Crash',
      sourceLang: 'vi-VN',
      targetLang: 'ja-JP',
      audioMode: 'mic',
    }).id;
    setup.close();

    const child = spawn(
      process.execPath,
      ['--import', 'tsx', join(__dirname, 'helpers/crash-writer.ts'), file, key.toString('hex'), meetingId],
      { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let acked = 0;
    let stderr = '';
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    const exited = new Promise<void>((res) => child.on('exit', () => res()));
    await new Promise<void>((resolve, reject) => {
      let buf = '';
      child.stdout.on('data', (d: Buffer) => {
        buf += d.toString();
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const l of lines) {
          const m = /^ack (\d+)$/.exec(l);
          if (m) acked = Number(m[1]);
        }
        if (acked >= 200) {
          child.kill('SIGKILL');
          resolve();
        }
      });
      child.on('exit', () => (acked >= 200 ? resolve() : reject(new Error(`tiến trình con dừng sớm: ${stderr}`))));
    });
    // Windows không có tín hiệu POSIX: kill() luôn là dừng cưỡng bức, nên chỉ chờ tiến trình thoát.
    await exited;

    const db = openEncryptedDatabase(file, key);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
    const rows = createRepositories(db).segments.listByMeeting(meetingId);
    db.close();
    // Mọi câu đã báo ghi xong phải còn; có thể thêm đúng 1 câu đã commit nhưng chưa kịp báo.
    expect(rows.length).toBeGreaterThanOrEqual(acked);
    expect(rows.length).toBeLessThanOrEqual(acked + 1);
    expect(rows.map((r) => r.tStartMs)).toEqual(rows.map((_r, i) => (i + 1) * 1000));
  }, 30_000);
});
