/**
 * Đo STT cho C02 (ADR-003): CER/WER theo ngôn ngữ, độ chính xác người nói, nhận diện ngôn ngữ,
 * độ trễ chữ tạm đầu tiên, và kiểm tra giới hạn số phiên đồng thời của nhà cung cấp.
 *
 * Cách dùng:
 *   SONIOX_API_KEY=... npm run eval:stt -- --probe
 *   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt [--translate]
 *   npm run eval:stt -- --provider fake --dir <thư mục>      (tự kiểm tra script, không tốn tiền)
 *
 * Tùy chọn:
 *   --fast        đẩy âm thanh nhanh nhất có thể (không đo được độ trễ)
 *   --translate   bật dịch hai chiều giữa 2 ngôn ngữ đầu trong `languages` của file chuẩn (Soniox)
 *   --no-endpoint tắt phát hiện hết câu (Soniox: phân biệt người nói chính xác hơn, câu dài hơn)
 *
 * Mỗi `<tên>.wav` cần `<tên>.json` (xem scripts/lib/reference.ts). Kết quả chi tiết ghi vào `<dir>/out/`
 * (cùng thư mục mẫu, đã gitignore). Không in key, không ghi nội dung ra log ngoài thư mục đó.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { FRAME_SAMPLES, TARGET_SAMPLE_RATE } from '../src/shared/audio/types';
import { SonioxSttProvider } from '../src/main/providers/stt/soniox';
import { FakeSttProvider, parseSttScript } from '../src/main/providers/stt/fake';
import type {
  SttError,
  SttEvent,
  SttLanguage,
  SttProvider,
  SttSegmentEvent,
  SttStartOptions,
} from '../src/main/providers/stt/types';
import { readReference, type Reference } from './lib/reference';
import { alignAndScore, percentile, speakerAccuracy, type HypSegment, type LangScore } from './lib/stt-metrics';
import { readWav16kMono } from './lib/wav-io';

interface Args {
  provider: 'soniox' | 'fake';
  dir: string;
  fast: boolean;
  probe: boolean;
  translate: boolean;
  endpoint: boolean;
}

function parseArgs(argv: string[]): Args {
  const get = (name: string) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const provider = get('--provider') ?? 'soniox';
  if (provider !== 'soniox' && provider !== 'fake') throw new Error('--provider phải là soniox hoặc fake');
  return {
    provider,
    dir: get('--dir') ?? 'tests/fixtures/stt',
    fast: argv.includes('--fast'),
    probe: argv.includes('--probe'),
    translate: argv.includes('--translate'),
    endpoint: !argv.includes('--no-endpoint'),
  };
}

function sonioxFromEnv(endpoint: boolean): SonioxSttProvider {
  const apiKey = process.env['SONIOX_API_KEY'];
  if (!apiKey) throw new Error('Thiếu biến môi trường SONIOX_API_KEY');
  return new SonioxSttProvider({ apiKey, endpointDetection: endpoint });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type TimedEvent = SttEvent & { receivedAt: number };
type TimedSegment = SttSegmentEvent & { receivedAt: number };
const isSegment = (e: TimedEvent): e is TimedSegment => e.type !== 'translation';

interface RunResult {
  events: TimedEvent[];
  errors: SttError[];
}

/** Đẩy âm thanh theo khung 100 ms; mặc định theo thời gian thực để đo độ trễ. */
async function runFile(
  provider: SttProvider,
  samples: Int16Array,
  options: SttStartOptions,
  fast: boolean,
): Promise<RunResult> {
  const events: TimedEvent[] = [];
  const errors: SttError[] = [];
  const session = await provider.start(options);
  const t0 = performance.now();
  session.onEvent((e) => events.push({ ...e, receivedAt: (performance.now() - t0) / 1000 }));
  session.onError((e) => errors.push(e));

  for (let i = 0, frame = 0; i < samples.length; i += FRAME_SAMPLES, frame++) {
    // Như thu âm thật: khung 100 ms chỉ có sau khi 100 ms đó trôi qua.
    if (!fast) {
      const due = t0 + ((frame + 1) * FRAME_SAMPLES * 1000) / TARGET_SAMPLE_RATE;
      const wait = due - performance.now();
      if (wait > 0) await sleep(wait);
    }
    session.write(samples.subarray(i, i + FRAME_SAMPLES));
    if (errors.length > 0) break;
  }
  await session.stop();
  return { events, errors };
}

interface FileReport {
  name: string;
  seconds: number;
  utterances: number;
  byLang: Record<string, LangScore>;
  speakerAccuracy: number;
  langIdAccuracy: number;
  latencies: number[];
  speakersSeen: string[];
  meanConfidence: number | null;
  /** Số ký tự bản dịch đã chốt (khi chạy --translate). */
  translatedChars: number;
  errors: SttError[];
}

function firstEventLatencies(ref: Reference, events: TimedEvent[]): number[] {
  const out: number[] = [];
  for (const u of ref.utterances) {
    const first = events.filter(isSegment).find((e) => e.tEnd > u.start && e.tStart < u.end);
    if (first) out.push(first.receivedAt - u.start);
  }
  return out;
}

function report(name: string, ref: Reference, samples: Int16Array, run: RunResult): FileReport {
  const segments = run.events.filter(isSegment);
  const finals: HypSegment[] = segments
    .filter((e) => e.type === 'final')
    .map((e) => ({ speaker: e.speaker, lang: e.lang, tStart: e.tStart, tEnd: e.tEnd, text: e.text }));
  const aligned = alignAndScore(ref.utterances, finals);
  const confidences = segments
    .filter((e) => e.type === 'final' && e.confidence !== null)
    .map((e) => e.confidence as number);
  return {
    name,
    seconds: samples.length / TARGET_SAMPLE_RATE,
    utterances: ref.utterances.length,
    byLang: aligned.byLang,
    speakerAccuracy: speakerAccuracy(ref.utterances, finals),
    langIdAccuracy: aligned.langIdAccuracy,
    latencies: firstEventLatencies(ref, run.events),
    speakersSeen: [...new Set(finals.map((f) => f.speaker ?? '(null)'))],
    meanConfidence: confidences.length ? confidences.reduce((a, b) => a + b, 0) / confidences.length : null,
    translatedChars: run.events.reduce((n, e) => n + (e.type === 'translation' ? e.finalText.length : 0), 0),
    errors: run.errors,
  };
}

const pct = (x: number) => (Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : '—');
const sec = (x: number) => (Number.isFinite(x) ? `${x.toFixed(2)} s` : '—');

function printSummary(reports: FileReport[], fast: boolean): void {
  const lines: string[] = [];
  lines.push(
    '| File | Giây | Câu | Lỗi nhận dạng theo ngôn ngữ | Người nói đúng | Ngôn ngữ đúng | Nhãn người nói | Tin cậy TB | Lỗi |',
  );
  lines.push('|---|---|---|---|---|---|---|---|---|');
  for (const r of reports) {
    const langs = Object.entries(r.byLang)
      .map(([l, s]) => `${l} ${s.unit} ${pct(s.rate)}`)
      .join('; ');
    lines.push(
      `| ${r.name} | ${r.seconds.toFixed(1)} | ${r.utterances} | ${langs} | ${pct(r.speakerAccuracy)} | ${pct(r.langIdAccuracy)} | ${r.speakersSeen.join(', ')} | ${r.meanConfidence?.toFixed(2) ?? '—'} | ${r.errors.map((e) => e.code).join(', ') || '—'} |`,
    );
  }

  const total: Record<string, LangScore> = {};
  let utt = 0;
  let spk = 0;
  let lid = 0;
  for (const r of reports) {
    for (const [l, s] of Object.entries(r.byLang)) {
      const t = (total[l] ??= { errors: 0, refUnits: 0, rate: 0, unit: s.unit });
      t.errors += s.errors;
      t.refUnits += s.refUnits;
    }
    utt += r.utterances;
    spk += r.speakerAccuracy * r.utterances;
    lid += r.langIdAccuracy * r.utterances;
  }
  const lat = reports.flatMap((r) => r.latencies);
  lines.push('');
  lines.push('**Tổng hợp**');
  lines.push('');
  for (const [l, t] of Object.entries(total)) {
    lines.push(`- ${l}: ${t.unit} ${pct(t.refUnits ? t.errors / t.refUnits : NaN)} (${t.errors}/${t.refUnits})`);
  }
  lines.push(`- Người nói đúng (NFR-ACC-003): ${pct(utt ? spk / utt : NaN)} trên ${utt} câu`);
  lines.push(`- Nhận đúng ngôn ngữ: ${pct(utt ? lid / utt : NaN)}`);
  if (fast) {
    lines.push('- Độ trễ: không đo (chạy --fast)');
  } else {
    const within = lat.filter((x) => x <= 1.5).length;
    lines.push(
      `- Độ trễ chữ đầu tiên (NFR-PERF-001): p50 ${sec(percentile(lat, 50))}, p90 ${sec(percentile(lat, 90))}, ≤ 1,5 s: ${pct(lat.length ? within / lat.length : NaN)}`,
    );
  }
  process.stdout.write(lines.join('\n') + '\n');
}

/** Kiểm tra nhanh: key có dùng được không, 2 phiên đồng thời (chế độ "Cả hai") có bị từ chối không. Tốn ~6 giây âm thanh. */
async function probe(provider: SttProvider): Promise<void> {
  const silence = new Int16Array(TARGET_SAMPLE_RATE * 3);
  const opts: SttStartOptions = { languages: ['vi-VN', 'ja-JP'] as SttLanguage[], phraseList: [] };
  process.stdout.write('1) Một phiên, nhận diện ngôn ngữ liên tục vi-VN + ja-JP… ');
  const one = await runFile(provider, silence, opts, false).catch((e: unknown) => ({
    events: [],
    errors: [{ code: 'unknown' as const, message: String(e) }],
  }));
  process.stdout.write(one.errors.length ? `LỖI ${one.errors.map((e) => e.message).join('; ')}\n` : 'OK\n');

  process.stdout.write('2) Hai phiên đồng thời (chế độ "Cả hai")… ');
  const both = await Promise.all(
    [0, 1].map(() =>
      runFile(provider, silence, opts, false).catch((e: unknown) => ({
        events: [],
        errors: [{ code: 'unknown' as const, message: String(e) }],
      })),
    ),
  );
  const errs = both.flatMap((r) => r.errors);
  process.stdout.write(errs.length ? `LỖI ${errs.map((e) => `${e.code}: ${e.message}`).join('; ')}\n` : 'OK\n');
  process.stdout.write(
    'Lưu ý: probe chỉ gửi im lặng nên không kiểm nhãn người nói và độ chính xác. Hai mục này cần bộ mẫu: npm run eval:stt -- --provider soniox --dir <thư mục>\n',
  );
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  if (args.probe) {
    await probe(sonioxFromEnv(args.endpoint));
    return;
  }
  if (!existsSync(args.dir)) throw new Error(`Không thấy thư mục mẫu ${args.dir}`);
  const wavs = readdirSync(args.dir)
    .filter((f) => f.endsWith('.wav'))
    .sort();
  if (wavs.length === 0) throw new Error(`Không có file .wav trong ${args.dir}`);
  const outDir = join(args.dir, 'out');
  mkdirSync(outDir, { recursive: true });

  const reports: FileReport[] = [];
  for (const wav of wavs) {
    const name = basename(wav, '.wav');
    const refPath = join(args.dir, `${name}.json`);
    if (!existsSync(refPath)) {
      process.stderr.write(`Bỏ qua ${wav}: thiếu ${name}.json\n`);
      continue;
    }
    const ref = readReference(refPath);
    const samples = readWav16kMono(join(args.dir, wav));
    const provider =
      args.provider === 'fake'
        ? new FakeSttProvider(parseSttScript(JSON.parse(readFileSync(join(args.dir, `${name}.fake.json`), 'utf8'))))
        : sonioxFromEnv(args.endpoint);
    process.stderr.write(`Đang chạy ${name} (${(samples.length / TARGET_SAMPLE_RATE).toFixed(1)} s)…\n`);
    const [a, b] = ref.languages;
    const options: SttStartOptions = { languages: ref.languages, phraseList: [] };
    if (args.translate && a && b) options.translation = { type: 'two_way', languageA: a, languageB: b };
    const run = await runFile(provider, samples, options, args.fast);
    writeFileSync(join(outDir, `${name}.${args.provider}.result.json`), JSON.stringify(run, null, 2));
    reports.push(report(name, ref, samples, run));
  }
  printSummary(reports, args.fast);
  writeFileSync(join(outDir, `summary.${args.provider}.json`), JSON.stringify(reports, null, 2));
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
