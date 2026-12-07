/**
 * Tiến trình con cho test NFR-REL-001: ghi liên tục câu chốt, báo "ack <số câu>" sau mỗi câu
 * đã commit. Test cha kill -9 tiến trình này giữa chừng rồi mở lại CSDL.
 * Tham số: <file CSDL> <khóa hex> <meetingId>
 */
import { createRepositories } from '../../../src/main/storage';
import { openEncryptedDatabase } from '../../../src/main/storage/database';

const [file, keyHex, meetingId] = process.argv.slice(2);
if (!file || !keyHex || !meetingId) throw new Error('thiếu tham số');
const db = openEncryptedDatabase(file, Buffer.from(keyHex, 'hex'));
const repos = createRepositories(db);

let n = 0;
const tick = (): void => {
  n++;
  repos.segments.insertFinal({
    meetingId,
    tStartMs: n * 1000,
    tEndMs: n * 1000 + 800,
    sourceChannel: 'mic',
    speakerLabel: String(n % 3),
    lang: 'vi-VN',
    text: `Câu số ${n} `.repeat(20),
    translation: `Sentence ${n}`,
  });
  process.stdout.write(`ack ${n}\n`);
  setImmediate(tick);
};
tick();
