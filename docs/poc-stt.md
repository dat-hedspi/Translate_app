# Speech recognition PoC (C02)

> Date: 2026-12-07 · Related: ADR-003, ADR-004 ([architecture.md](architecture.md)), USER-P4-7 ([srs.md](srs.md) v1.3), NT-02
> Status: **provider chosen (Soniox); `--probe` passed (2026-12-07); no accuracy measurements yet.** Measurements need a real sample set (section 4).

## 1. Conclusion

- **Choose Soniox** (`stt-rt-v6`, real-time WebSocket) for both speech recognition and translation in the same stream. Confirmed by the user on 2026-12-07 (USER-P4-7).
- **Reject Azure AI Speech.** The free F0 tier does not meet two Must requirements:
  - the "Cả hai" (Both) mode (FR-AUD-003) needs 2 concurrent sessions, F0 allows only 1;
  - real-time speaker diarization (FR-SPK-001): F0 says "Not applicable".
  
  Upgrading to S0 charges speaker diarization separately by the hour, and a separate translation service would still be needed.
- The conclusion above is **based on official documentation, with no accuracy measurements yet.** NT-02 is closed after running `eval-stt` on the sample set (section 4). If Soniox does not meet the thresholds, record the measurements here and decide again. The `SttProvider` adapter allows switching providers.

## 2. Comparison (official documentation, read on 2026-12-07)

| Criterion (ADR-003) | Azure AI Speech | Soniox |
|---|---|---|
| Vietnamese, Japanese, English; streaming; provisional text | Yes | Yes (transcription "available in every supported language") |
| Continuous language identification (FR-TRN-009) | Yes, up to 10 languages, `Continuous` mode | Yes, per token; real-time labels may be revised |
| Real-time speaker diarization (FR-SPK-001) | Via `ConversationTranscriber`. Limits table: F0 "Not applicable", S0 240 minutes/session | Yes, up to 15 speakers/session. Documentation says real-time is less accurate than batch, and enabling endpoint detection lowers accuracy |
| Concurrent real-time sessions | F0: **1, cannot be raised**; S0: 100 | 10 (request an increase in the Console) |
| Custom vocabulary (FR-TRN-008) | Phrase list | `context.terms`, `context.translation_terms` (up to 8,000 tokens) |
| Translation in the same stream | `TranslationRecognizer` exists but without speaker labels (per an answer on Microsoft Q&A; no official documentation found) | Yes: `one_way` / `two_way` for one language pair; a third language is only transcribed as source text |
| Confidence (FR-TRN-013) | `NBest[0].Confidence` (Detailed format) | `confidence` 0..1 on each token |
| No training on customer data (CON-03) | "Microsoft does not use customer data to improve its Speech models" | "your audio and transcripts are never used to improve Soniox models or services" |
| Data retention | Real-time: "no data is stored at rest"; audio logging off by default | Real-time: not stored; "Logs never contain raw audio or transcript content" |
| Price | F0: 5 hours of audio/month free. S0 price and diarization fee: the pricing page showed no figures when checked | $0.12/hour (includes speakers, language). Translation is charged per output text token, BA estimate ~$0.06/hour (the pricing page contradicts itself). Prepaid credit, no monthly fee |
| Other limits | — | Up to 300 minutes of audio per stream; up to ~2 MB per message |

**Sources:**
- Azure:
  - [Data and privacy for Speech to text](https://learn.microsoft.com/en-us/legal/cognitive-services/speech-service/speech-to-text/data-privacy-security)
  - [Speech encryption of data at rest](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-encryption-of-data-at-rest)
  - [Audio and transcription logging](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/logging-audio-transcription)
  - [Quotas and limits](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/speech-services-quotas-and-limits)
  - [Language identification](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-identification)
  - [Configure LID and diarization](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/configure-language-identification-diarization)
  - [Speech pricing](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/)
  - [Microsoft Q&A on speaker ID in speech translation](https://learn.microsoft.com/en-us/answers/questions/1654426/how-to-get-speaker-identification-in-speech-transl)
- Soniox:
  - [Pricing](https://soniox.com/pricing)
  - [WebSocket API](https://docs.soniox.com/stt/api-reference/websocket-api)
  - [Real-time translation](https://docs.soniox.com/translation/stt-translation)
  - [Speaker diarization](https://docs.soniox.com/stt/concepts/speaker-diarization)
  - [Language identification](https://docs.soniox.com/stt/concepts/language-identification)
  - [Context](https://docs.soniox.com/stt/concepts/context)
  - [Limits and quotas](https://docs.soniox.com/stt/rt/limits-and-quotas)
  - [Security and privacy](https://docs.soniox.com/security-and-privacy)
  - [Models](https://docs.soniox.com/stt/models)

## 3. What was done in C02

- `SttProvider` (interface), `FakeSttProvider` (JSON scripts), `SonioxSttProvider` + `SonioxSegmenter` in `src/main/providers/stt/`. Unit tests with a fake socket, no network calls.
- `scripts/eval-stt.ts`: CER (Japanese) / WER (Vietnamese, English), speaker accuracy (best label matching), correct language detection, first-text latency (p50 / p90 / share ≤ 1.5 seconds), average confidence.
- `scripts/make-stt-sample.ts`: joins short recordings (one speaker per clip) into a sample conversation with reference timings.
- The scripts were self-checked with the fake provider: the metrics match hand-calculated results.
- An Azure adapter was drafted against the SDK 1.53 typings and then dropped, because the user chose Soniox and the adapter had never run with a real key.

## 4. How to run the measurements (needs the user)

1. Create an account at console.soniox.com, top up a small amount ($5 is more than enough for the PoC: 1 hour of audio ~$0.18), create an API key.
2. Test the key and the "Cả hai" (Both) mode (uses ~6 seconds of audio):
   ```
   SONIOX_API_KEY=... npm run eval:stt -- --probe
   ```
3. Prepare the sample set in `tests/fixtures/stt/` (this folder is gitignored, never goes to git):
   - Quick way: record short sentences one by one with the app's "Kiểm tra âm thanh (tạm)" (Audio check (temporary)) screen (the "Ghi thử 10 giây" (10-second test recording) button), or with a phone. One speaker per clip; write down exactly what was said. Then write `manifest.json` and join them:
     ```
     npm run make:stt-sample -- tests/fixtures/stt/clips/manifest.json tests/fixtures/stt/hoithoai1
     ```
   - Per TBD-02: Japanese ↔ Vietnamese and English ↔ Vietnamese, ≥ 200 sentences per direction for the official target. For the PoC, about 20–30 sentences per direction with 2–3 speakers is enough to see the trend.
4. Measure:
   ```
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt --translate      # record translation tokens for C03
   SONIOX_API_KEY=... npm run eval:stt -- --dir tests/fixtures/stt --no-endpoint    # compare speaker accuracy
   ```
5. Copy the summary table into section 5.

## 5. Measurements (NT-02)

Thresholds (TBD-04, NFR-ACC-003, NFR-ACC-004, NFR-PERF-001):
- Japanese: CER ≤ 10%;
- English: WER ≤ 10%;
- Vietnamese: WER ≤ 15%;
- correct speaker ≥ 85% of sentences;
- first provisional text ≤ 1.5 seconds.

| Date | Configuration | ja CER | en WER | vi WER | Correct speaker | Correct language | Latency p50 / p90 | Conclusion |
|---|---|---|---|---|---|---|---|---|
| | Soniox, endpoint on | not yet | not yet | not yet | not yet | not yet | not yet | |
| | Soniox, endpoint off | not yet | not yet | not yet | not yet | not yet | not yet | |
| 2026-12-07 | `--probe`: key + 1 vi-VN/ja-JP session + 2 concurrent sessions | — | — | — | — | — | — | **Pass**: key valid, 2 concurrent sessions not rejected ("Cả hai" (Both) mode is feasible). The probe only sends silence, so it does not measure accuracy |
