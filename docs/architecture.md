# Proposed architecture: Realtime meeting translation app

> Version: 1.3 · Date: 2026-12-07 · Input: [srs.md](srs.md) v1.3
> v1.1: realtime translation via Azure Translator; context check and memo via Claude Code running in the background (the user's Claude plan); Claude API dropped.
> v1.2: updated ADR-002 with the results of spike C01 (Linux uses `parec`; Windows/macOS use Electron loopback; frames sent via `ipcRenderer.send`).
> v1.3: C02 switches the provider to **Soniox** for recognition and translation in a single stream (ADR-003, ADR-004, §5); confirmed by the user (USER-P4-7).
> Context: personal project, all code written by AI (vibe code), priority is getting a usable build out as fast as possible.
> ADRs are in **Proposed** status. ADR-002 was updated after spike C01 (finalised per OS once manual test results are in, see [test-log.md](test-log.md)); ADR-003 chose Soniox in C02, pending the NT-02 measurements (see [implementation-plan.md](implementation-plan.md)).

## 1. Overview

```mermaid
graph LR
    subgraph Renderer["Renderer (React + TypeScript) — UI only"]
        UI1["Create meeting"]
        UI2["Two-pane screen"]
        UI3["Mini window"]
        UI4["History / Details / Memo"]
        UI5["Glossary · Settings · Device check"]
    end
    subgraph Main["Main process (Node + TypeScript) — all business logic"]
        SES["M-SESSION: meeting state machine, pipeline orchestration"]
        AUD["M-AUDIO: capture microphone / system audio → PCM 16 kHz mono"]
        STT["M-STT: speech recognition adapter"]
        MT["M-MT: align Soniox translation by sentence + glossary"]
        VER["M-VERIFY: context check of translations, in batches"]
        MEMO["M-MEMO: memo generation"]
        CCR["M-CCRUNNER: run Claude Code in the background"]
        BUF["M-BUFFER: buffer audio temporarily when offline"]
        STORE["M-STORE: encrypted SQLite + FTS5"]
        GLO["M-GLO: glossary, Excel import/export"]
        EXP["M-EXPORT: .docx export"]
        SET["M-SETTINGS: API key (safeStorage), configuration"]
        UPD["M-UPDATE: electron-updater"]
    end
    HELPER["macOS native helper (Swift, ScreenCaptureKit) — only if needed"]
    SX["Soniox realtime (recognition + translation, WebSocket)"]
    CC["Claude Code CLI on the machine (the user's Claude plan)"]
    GH["GitHub Releases"]

    Renderer <-- "Typed IPC (contextBridge)" --> Main
    AUD --> SES
    HELPER -. "PCM via stdout" .-> AUD
    SES --> STT --> SX
    STT --> MT --> SES
    SES --> VER --> CCR
    SES --> MEMO --> CCR
    CCR --> CC
    SES --> BUF
    SES --> STORE
    GLO --> STORE
    UPD --> GH
```

**Realtime flow for one sentence:** microphone / system audio → M-AUDIO (PCM 16 kHz) → M-STT (Soniox, a single stream; returns draft sentences, final sentences, language, speaker, confidence and translation tokens) → M-MT (aligns the translation to the sentence) → M-SESSION (writes the segment and translation to M-STORE) → pushes an event over IPC → the renderer draws the two panes. In parallel, M-VERIFY batches unchecked sentences every 20 seconds / 8 sentences and sends them, with context, to Claude Code running in the background; translations that get fixed are updated in the DB and the UI (FR-TRN-007, 018..022).

## 2. Architecture decisions (ADR)

### ADR-001: Electron + TypeScript + React for the desktop app
- **Context:** need a single codebase that runs on Windows, macOS and Linux (CON-01) and that AI can write quickly with few bugs.
- **Decision:** Electron (latest stable), Vite, React, strict TypeScript. Packaged with electron-builder.
- **Rationale:** everything uses one language (TS), and AI has a lot of training data for it, so it writes it well. Built-in `safeStorage`, `desktopCapturer`, always-on-top windows, auto-update.
- **Trade-off:** large installer (~100 MB), uses more RAM than Tauri. Acceptable under the proposed NFR-PERF-004 (≤ 600 MB).
- **Rejected alternative:** Tauri. Smaller, but the audio part would need Rust, and AI often needs many rounds to fix compile errors, which is slower when vibe coding.
- **Applies to:** all FRs; FR-SYS-001, FR-DSP-011.

### ADR-002: Audio capture
- **Microphone:** `getUserMedia` + AudioWorklet in the renderer. `echoCancellation`, `noiseSuppression` enabled; `autoGainControl` **disabled** (C18: on Linux Chromium's AGC changes the OS source volume, it lowered the monitor source to 8%). Devices named "Monitor of …" are filtered out of the microphone list (`isMicInput`). The worklet downmixes to mono; the renderer's main thread resamples to PCM 16 kHz mono Int16 (`StreamingResampler`, windowed-sinc, with anti-aliasing filter) and sends 100 ms frames to main via `ipcRenderer.send('audio:frame')`.
  - *Change from v1.1:* MessagePort dropped. 10 frames / second / source, 3.2 KB per frame, so plain IPC is sufficient and simpler. Switch to MessagePort only if C17 measures latency problems.
- **System audio (spike C01 results, Electron 45.6.1):**

| OS | Chosen approach | Evidence | Fallback |
|---|---|---|---|
| Windows 10/11 | `setDisplayMediaRequestHandler` returns `audio: 'loopback'`; the renderer calls `getDisplayMedia` and drops the video track | Electron 45 docs (`electron.d.ts`, `Streams.audio`): loopback "currently only supported on Windows". **Not manually tested yet** | WASAPI loopback native addon |
| macOS 14.2+ | Same as Windows. Since Electron 39, Chromium uses CoreAudio Tap on macOS 14.2+. Requires the `NSAudioCaptureUsageDescription` key in Info.plist (already added to electron-builder) and the "System Audio Recording" permission; without the permission the track is in the `ended` state and the app reports `system-audio-denied` | Current desktopCapturer docs; PR electron#53646. **Not manually tested yet** | Swift ScreenCaptureKit helper |
| macOS 13–14.1 | Unclear whether loopback works (CoreAudio Tap needs 14.2) | None yet | Swift ScreenCaptureKit helper (`SCStream`, `capturesAudio`) if the manual test fails |
| Ubuntu 22.04+ | Main process runs `parec --device=@DEFAULT_MONITOR@ --format=s16le --rate=16000 --channels=1 --raw`; PulseAudio / PipeWire (pipewire-pulse) converts the format automatically | Spike on Ubuntu + PulseAudio: playback audio captured (RMS 0.09–0.16). Chromium does **not** list the "Monitor of …" source as a microphone; loopback via `getDisplayMedia` fails intermittently with `Invalid capture constraints` | If `parec` is missing, instruct `sudo apt install pulseaudio-utils`. `pw-record` not used because the available version does not document how to output raw audio to stdout |

- **Linux pitfall:** the monitor source volume may be set very low (dev machine: 8%, −66 dB), in which case the capture is almost silent. The app reads this level with `pactl get-source-volume @DEFAULT_MONITOR@`, warns when it is below 50% and offers a "Đặt về 100%" (Set to 100%) button. The app changes it only when the user presses the button.
- **Permissions (FR-AUD-007):** main checks before capturing: microphone on macOS / Windows via `systemPreferences.getMediaAccessStatus` (macOS prompts if undecided), Screen Recording on macOS, `parec` on Linux. The renderer additionally reports errors that can only be detected when opening the stream (microphone denied, track `ended`). The `media` permission is granted only to the app's own pages.
- **"Cả hai" (Both) (FR-AUD-003):** two separate streams, each with its own STT session. This way the audio source of every sentence is known for sure (FR-SPK-004) and the audio is not mixed. Linux spike: two separately recorded files; with headphones, the playback audio appears only in the system stream.
- **Risk:** the microphone picks up speaker output during online meetings, producing duplicate sentences. Headphones are recommended.
- **Duplicate sentence filter (C09, `src/main/meeting/echo-filter.ts`):** two sentences from different sources that start ≤ 2 seconds apart and are ≥ 75% similar (Dice coefficient on character bigrams, ignoring punctuation / whitespace / case) are treated as duplicates. The system audio sentence is kept: a microphone sentence arriving later is dropped; a microphone sentence already displayed is removed when the duplicate system sentence arrives (event `segment-removed`). The 75% threshold is provisional, to be tuned after real meetings.
- **Modules:** `src/main/audio/` (`AudioSource`, `AudioCaptureService`, `LinuxSystemSource`, `permissions`), `src/renderer/audio/` (worklet, `capture.ts`), `src/shared/audio/` (resample, PCM, WAV).
- **Status:** Linux **finalised**. Windows, macOS **pending manual test** per [test-log.md](test-log.md).

### ADR-003: Speech recognition (STT) via adapter: Soniox chosen
- **`SttProvider` interface** (`src/main/providers/stt/types.ts`): `start({languages, phraseList, translation?}) → SttSession` with `write(pcm)`, `stop()`, `onEvent`, `onError`. Events: sentence `partial | final` `{segmentId, text, lang, speaker, confidence, tStart, tEnd}` and `translation {finalText, pendingText, lang}`. Fake: `FakeSttProvider` reads a JSON script.
- **Selection criteria:**
  1. Supports Vietnamese, Japanese, English, streaming, emits draft sentences.
  2. Continuous language identification (FR-TRN-009).
  3. Realtime speaker diarization.
  4. Custom vocabulary (FR-TRN-008).
  5. Terms: no retention, not used for training (CON-03).
  6. Accuracy (NFR-ACC-004), latency, cost.
- **Research results in C02** (official documentation, read on 2026-12-07; details and sources in [poc-stt.md](poc-stt.md)):

| Criterion | Azure AI Speech, F0 tier | Soniox `stt-rt-v6` |
|---|---|---|
| 3 languages, streaming, draft sentences | Yes | Yes |
| Continuous language identification | Yes (up to 10 languages) | Yes, per token |
| Realtime speaker diarization | The limits table lists F0 as "Not applicable"; S0 charges separately per hour | Yes, up to 15 speakers, included in the price |
| Concurrent sessions | **1, cannot be raised** ("Cả hai" (Both) mode needs 2) | 10 |
| Custom vocabulary | Phrase list | `context.terms`, `translation_terms` |
| Translation in the same stream | Not available together with speaker diarization | Yes (`one_way` / `two_way`) |
| No training, no retention | Yes ("does not use customer data to improve its Speech models"; logging off by default) | Yes ("never used to improve Soniox models"; realtime not stored) |
| Price | F0: 5 audio hours/month free; S0 price figures not obtained | $0.12/hour (includes speaker, language); translation billed per token |

- **Decision (confirmed by the user 2026-12-07, USER-P4-7):** **Soniox** via WebSocket `wss://stt-rt.soniox.com/transcribe-websocket`, model `stt-rt-v6`, the `ws` package in the main process, authenticated with the `Authorization: Bearer` header. Adapter: `SonioxSttProvider` + `SonioxSegmenter` (assembles tokens into sentences on `<end>` / `<fin>` / speaker change).
- **Rejected:** Azure AI Speech. The F0 tier cannot run "Cả hai" (Both) mode and has no realtime speaker diarization; S0 charges extra for speaker diarization and still needs a separate translation service. The trial Azure adapter written in C02 has been removed (it was never run with a real key).
- **Status:** chosen, **pending NT-02 measurements** on the real sample set (`npm run eval:stt`). If the thresholds are not met, record the measurements in poc-stt.md and decide again; the adapter allows switching providers without changing the rest.

### ADR-004: Realtime translation with Soniox, context check and memo with Claude Code running in the background
- **Context:** personal project, aiming for zero API costs (USER-P4-5, USER-P4-6). The user already has a Claude plan.
- **Realtime translation (FR-TRN-005, 006, 008, 009), revised in v1.3:**
  - Soniox translates directly within the recognition stream: `translation: {type: "two_way", language_a, language_b}` based on the meeting's source – target language pair. A third language is only transcribed as source text, not translated, consistent with FR-TRN-009.
  - Glossary: `context.translation_terms` (`{source, target}`) and `context.terms`, sent once when the session starts.
  - **Done in C10:** `terms` = source terms of the selected glossaries; `translation_terms` = terms that have a translation between the meeting's two languages, in both directions (because of `two_way`), on conflict the glossary selected first wins; at most 500 entries. Editing a glossary in use → reopen the session (FR-GLO-008). Claude Code also receives the term list when checking translations (C19).
  - **Glossary Excel file (C10, `exceljs`):** sheet `Tu dien`, fixed header `Thuật ngữ gốc | Ngôn ngữ gốc (vi / en / ja) | Tiếng Việt | Tiếng Anh | Tiếng Nhật` (Source term | Source language (vi / en / ja) | Vietnamese | English | Japanese); a wrong header = wrong template, no rows are imported. Duplicate terms are matched case-insensitively.
  - Aligning the translation to each sentence: the Soniox docs only say translation tokens arrive after the source text "chunk by chunk", not aligned 1-1, with no end-of-sentence marker. The alignment approach is done in **C03** based on real-run data recorded in C02.
  - **Provisional rules (C07, `src/main/meeting/translation-aligner.ts`), to be re-checked in C03 with real data:**
    1. Final sentences in the source or target language enter a queue in finalisation order; third-language sentences do not (Soniox does not translate them).
    2. Finalised translation text is appended to the sentence at the head of the queue; the head sentence is complete when its translation has as many sentence-ending punctuation marks as the source text (minimum 1), and the remainder carries over to the next sentence.
    3. Anti-stall: when the queue exceeds 3 sentences, finalise the head sentence with what it has so far.
    4. Session end / pause: finalise everything; sentences with no text at all become "Chưa dịch" (Not translated yet) (FR-TRN-011).
    5. The draft translation (FR-TRN-006) is shown on the head sentence; when the queue is empty it is shown under the sentence currently being spoken.
  - **FR-TRN-009 with `two_way` (C07):** Soniox also translates sentences in the target language into the source language. The app still puts those sentences into the queue to keep the alignment in step, but discards their translation and marks them "Không dịch" (Not translated). As a result, reversing the translation direction (FR-MEET-012) does not require reopening the Soniox session: it only changes which sentences show a translation.
  - The `Translator` interface is kept for the fallback option **Azure AI Translator** (F0 tier 2 million characters/month, dynamic dictionary) if Soniox translation is turned off. Written only when needed.
  - Cost: ~$0.06/hour for translation (BA estimate from token pricing; the Soniox pricing page contradicts itself, confirm with a real invoice).
- **Context check (FR-TRN-007, 018..022) — module M-VERIFY:**
  - Batch unchecked final sentences every 20 seconds or 8 sentences.
  - Send along: topic, glossary, the previous 10–20 sentences (source text + finalised translation).
  - Receive JSON `[{segment_id, status: "ok" | "fixed", translation}]`, validated with zod; on a malformed response resend once, if still malformed keep "chưa kiểm tra" (not checked).
  - Never overwrite a translation the user has edited manually.
- **Memo (FR-MEMO-001..013) — `MemoGenerator` interface, the real implementation uses M-CCRUNNER:**
  - Input: transcript after checking, marked sentences, notes.
  - Requires JSON output following a 4-part schema, every item with `source_times[]`.
  - Fallback: a "Sao chép prompt + bản ghi" (Copy prompt + transcript) button and a field to paste the result (FR-MEMO-013).
  - **Finalised in C12** (`src/main/meeting/memo-service.ts`, `memo-format.ts`, prompt `src/main/prompts/memo.md`):
    - No separate `MemoGenerator` interface: `MemoService` calls `ClaudeCodeRunner` directly (which already has a Fake), enough to test without calling the real Claude.
    - The transcript is sent via stdin as text `[mm:ss] Người nói: lời gốc => bản dịch` (`[mm:ss] Speaker: source text => translation`), marked sentences carry `[QUAN TRỌNG]` (IMPORTANT), together with manual notes; manually edited content is used where present. Claude returns 4-part JSON (`summary`, `decisions`, `action_items{owner,task,due}`, `open_issues`), every item with `source_times[]`.
    - The memo header (name, date and time, duration, customer, participants, topic) is built by the app from the database, not by Claude. The app converts the JSON to markdown; malformed timestamps are dropped.
    - Stored as `memos.content_json = {version:1, content}` (Claude / pasted JSON) or `{version:1, markdown}` (pasted text); the manually edited version as `edited_json = {version:1, markdown}`. Regenerating deletes the manual edit (after user confirmation).
    - Order when a meeting ends: `VerifyQueue.finish` (catch-up check) → memo generation, in the background; timeout 300 seconds; on a malformed response resend once. Content is not yet displayed progressively during generation (the "progressive display" part of NFR-PERF-003 is deferred).
- **Connection loss (C09, `src/main/meeting/meeting-session.ts`):**
  - Network error / transient Soniox error, or the session cannot be opened: the meeting stays In progress, audio keeps being captured, audio is buffered temporarily in RAM (up to 10 minutes), reconnect attempts after 2, 5, 10, 20, 30 seconds (then every 30 seconds).
  - When the network is back: open the live session first so new sentences appear immediately; the buffered part gets catch-up translation through a **separate Soniox session**, sent at 4× real time (Soniox docs: "real time or faster"; up to 10 concurrent sessions); sentence timestamp = time buffering started + time within the session. If the catch-up translation session fails midway, the next attempt resends the whole segment but skips the sentences already inserted.
  - Beyond 10 minutes: stop buffering, warn, record a `gap {fromMs, toMs}` event.
  - Ending while buffered audio remains: catch-up translation still runs when the network is available; the memo waits for `whenCaughtUp` before running the catch-up check and generating the memo (FR-TRN-016).
  - Key rejected / quota exhausted (`auth`, `quota`): Interrupted and reported clearly (FR-CFG-006), no automatic retry.
  - "Chưa dịch" (Not translated yet) sentences (translation did not arrive before the session closed): `VerifyQueue` sends them with an empty translation and Claude Code re-translates them (FR-TRN-011). Without Claude Code the sentence stays "Chưa dịch".
- **M-CCRUNNER (running Claude Code in the background):**
  - Calls the `claude` CLI in non-interactive mode (headless, `-p`), with JSON output.
  - During a meeting, keep **one continuously running session** (stream JSON input/output) to avoid a few seconds of startup per batch. If that mode is unstable, call `-p` per batch.
  - **The exact CLI flags must be taken from the current Claude Code documentation in chunk C19**, not written from memory.
  - **Finalised in C19** (per `claude --help` version 2.1.333 and code.claude.com/docs/en/headless, read 2026-12-08; file `src/main/claude/claude-code-runner.ts`):
    - `claude -p --output-format json --json-schema <schema>`; the valid result is in the `structured_output` field, and its absence is treated as malformed. The schema is generated from zod, **with the `$schema` key removed** (the CLI reports "not a valid JSON Schema" if it is present).
    - `--tools ""` (disables all tools), `--strict-mcp-config`, `--disable-slash-commands`, `--no-session-persistence`, `--setting-sources project` and runs in an empty temporary directory (does not load the user's hooks / settings), `--system-prompt` is the fixed checking prompt; meeting data goes only through stdin.
    - **Do not use `--bare`**: that mode does not read the Claude plan's OAuth login.
    - A separate `-p` call per batch (the fallback above); the continuously running session is not used yet. Real run 2026-12-08: a 2-sentence batch took ~4 seconds.
    - Errors: exit code ≠ 0 or `is_error`; the text in `result` is read to classify not-logged-in / quota exhausted (FR-TRN-021). The old npm build on Windows (`claude.cmd`) runs through a shell, so only fixed flags are passed, instructions are merged into stdin, and there is no `--json-schema` (still validated with zod).
  - **Safety:** runs in an empty temporary directory, all tools disabled (no file reads/writes, no command execution), exchanges only text via stdin/stdout, with a timeout.
  - The model is Claude Code's default, changeable in Settings.
  - Installation / login is checked with a version command and a short test call (FR-CFG-007).
- **Credentials:**
  - The app does **not** read, store or use the Claude plan's token. The app only calls the Claude Code CLI that you have logged into yourself (`claude` login or `claude setup-token`).
  - Personal use only; the app is not released for others to share the plan.
  - Each check batch and memo counts against your Claude plan quota; when the quota is exhausted the app behaves per FR-TRN-021.
- **Data:**
  - Content sent through Claude Code on a personal plan is subject to Anthropic's consumer terms; the setting that allows data to be used to improve models must be turned off (NFR-SEC-004, TBD-12).
  - Soniox: verified in C02, does not use data for training, realtime mode does not store (NFR-SEC-004).
- **Rejected alternatives:**
  - Claude API: best quality and speed, but incurs costs; kept as an upgrade option because it shares the `Translator` / `MemoGenerator` interfaces.
  - Calling Claude Code per sentence: slow and consumes quota.
  - Using the Claude plan token to call the API directly: contrary to the token's intended purpose, risk of the account being blocked.

### ADR-005: Encrypted local storage
- **Database:** SQLite via `better-sqlite3-multiple-ciphers` (SQLCipher), with FTS5 for search (FR-HIS-002).
- **Encryption key:** randomly generated on first run, wrapped with Electron `safeStorage` (Windows DPAPI / macOS Keychain / Linux libsecret), so it is tied to the OS account (NFR-SEC-001). The API key is stored with the same mechanism (NFR-SEC-002).
- **Done in C04** (`src/main/storage/`):
  - `better-sqlite3-multiple-ciphers` 13.2 (SQLite 3.54, prebuilt N-API builds for all 3 operating systems; shared between Node for tests and Electron, no rebuild needed). SQLCipher v4 encryption, 32-byte raw key.
  - The key is stored in `<userData>/data/db.key`, wrapped with the asynchronous `safeStorage` API (the synchronous one is deprecated since Electron 45). If the key file is lost while a database exists, an error is reported; a new key is not created automatically.
  - On Linux without a keyring (backend `basic_text`) the app still runs but flags weak protection; C05 will warn about it.
  - Search: FTS5 tokenizer `trigram remove_diacritics 1` (substring matching, diacritic-insensitive). The letter "đ" is pre-converted to "d" in both the index and the query. Words shorter than 3 characters are joined with the adjacent word; if the whole query is shorter than 3 characters (e.g. "会議") the search uses LIKE.
  - Packaging: only the `.node` file for the target OS is bundled (electron-builder.yml).
- **Writing data:**
  - Each final sentence is written immediately in its own transaction, WAL mode, `synchronous = FULL`, so at most < 10 seconds is lost (NFR-REL-001). kill -9 test while writing: no fully written sentence is lost.
  - **Revised in C09:** audio buffered temporarily during network loss is kept in **RAM**, not written to disk (`src/main/meeting/hold-buffer.ts`): 10 minutes of PCM 16 kHz mono ≈ 19 MB per source. Once catch-up translation is done it is overwritten with zeros and discarded (NFR-SEC-005). Since nothing is written to disk, no encryption is needed and no files are left behind; the trade-off is that quitting the app before catch-up translation finishes loses that part (the memo can still be regenerated manually, FR-MEMO-012). The original plan was an encrypted temporary file.
- **Main tables:**
  - `meetings` (id, name, customer, participants, topic, source, target, audio source, status, start/end time)
  - `segments` (id, meeting_id, t_start, t_end, source_channel, speaker_id, lang, text, text_edited, translation, translation_edited, status: draft/final/not translated yet/not translated, low_confidence, important)
  - `speakers` (meeting_id, label, display_name)
  - `notes`, `memos` (json, edited_json, created_at)
  - `glossaries`, `terms` (glossary_id, src, src_lang, vi, en, ja)
  - `meeting_glossaries`, `events` (translation direction reversal, connection loss, audio source change)
  - `settings`

### ADR-006: Packaging and updates
- **Packaging:** electron-builder produces NSIS (.exe), DMG (macOS: Intel + Apple Silicon), AppImage and .deb (Linux).
- **Updates:** `electron-updater`, released via **GitHub Releases** of a personal repo (TBD-07). Built with GitHub Actions on 3 operating systems.
- **Code signing:**
  - **Optional** for a personal project. Without signing, Windows shows a SmartScreen warning and macOS requires right-click → Open.
  - On macOS, auto-update only works reliably with an Apple Developer ID and notarization. Without them, updating means downloading the new DMG (FR-SYS-002 still reports that a new version is available).

- **Done in C16:**
  - `electron-builder.yml`: NSIS x64 (per-user install, asks about deleting data on uninstall via `build/installer.nsh`, does not ask when uninstalling for an update), DMG + zip for x64 and arm64 (ad-hoc signing `identity: '-'`, `hardenedRuntime: false`), AppImage + deb x64 (deb additionally depends on `pulseaudio-utils`). `productName` has no diacritics (`Dich hop`) for a safe install path; the display name "Dịch họp" is set on the shortcut, Apps & features, the Linux menu, `CFBundleDisplayName`. Installer file name `translate-app-<version>-<os>-<arch>.<ext>`.
  - Fixed data directory `<appData>/translate-app` (set in main), identical between the dev build and the installed build.
  - Release: `.github/workflows/release.yml` runs when a `v*` tag is pushed (checks on Ubuntu, builds on Windows / macOS / Ubuntu), `--publish always` with `publish.provider=github`, `releaseType=release`. The main configuration does not set `publish`, so trial builds work on machines without the repo (`npm run dist:linux`); such a build has no `provider` in `app-update.yml`, so the app treats it as not auto-updating.
  - `UpdateService` (`src/main/update/update-service.ts`): checks 5 seconds after the app opens; does not download automatically, does not install on quit; the user clicks Download and then Restart; blocked during a meeting (FR-SYS-004); on error keeps the old version (FR-SYS-005). Unsigned macOS: a button opens the Release page to download the DMG.
  - FR-SYS-009 on macOS / Linux: a "Xóa toàn bộ dữ liệu" (Delete all data) button in Settings (deletes `data`, `debug-recordings`, restarts) per TBD-13.

### ADR-007: Process separation and security
- **The main process holds:** API key, database, all network calls. Renderer `contextIsolation: true`, `nodeIntegration: false`, calls APIs only through a typed preload (a single shared `ipc-contract.ts` file).
- **Logging** (NFR-OBS-001): `electron-log`, with a filter that strips meeting content and keys before writing.

### ADR-008: Testing strategy for AI-written code
- **Unit (Vitest):**
  - meeting state machine
  - repository
  - translation context assembly
  - Excel import
  - offline buffer
- **Fake adapters:** `FakeSttProvider` replays a JSON script file (draft/final sentences/language/speaker), `FakeTranslator`, `FakeClaudeCodeRunner` (returns predefined JSON, simulates slowness / quota exhaustion / malformed output). This lets E2E run without a network or keys.
- **E2E (Playwright for Electron):** the main use cases UC-02, 03, 04, 07, 09, 11 with fake adapters.
- **Real measurement suite** (`scripts/eval-*`): STT, translation, latency on sample audio files, used for NFR-ACC/PERF. Not run in CI, costs money.
- **Rule:** every chunk must have green tests and a clean `npm run typecheck && npm run lint && npm test` before moving on to the next chunk.

## 3. Directory structure

```
/src
  /main            # Electron main: session, audio, stt, mt, memo, store, glo, export, settings, update
    /providers     # stt/azure.ts, stt/fake.ts, mt/azure.ts, mt/fake.ts, claude-code/runner.ts, claude-code/fake.ts
  /preload         # contextBridge, ipc-contract.ts
  /renderer        # React: pages/, components/, i18n/vi.json
  /shared          # types, ipc-contract, state machine definitions
/native/macos-audio # Swift helper (only if C01 needs it)
/scripts           # eval-stt.ts, eval-mt.ts, eval-latency.ts, soak.ts
/tests             # unit, e2e, fixtures (fake STT scripts, sample audio files not pushed to git)
/docs              # srs, use-cases, rtm, architecture, implementation-plan
```

## 4. Module ↔ requirement area mapping

| Module | FR area | ADR |
|---|---|---|
| M-AUDIO | AUD | ADR-002 |
| M-STT | TRN-001..004, 013, SPK-001, 004, 005 | ADR-003 |
| M-MT | TRN-005, 006, 008, 009 (Soniox in the STT stream; per-sentence translation alignment) | ADR-004 |
| M-VERIFY | TRN-007, 018..022 | ADR-004 |
| M-CCRUNNER | shared by M-VERIFY, M-MEMO; CFG-007 | ADR-004 |
| M-SESSION | MEET, TRN-010..012, 014..017 | ADR-007 |
| M-BUFFER | TRN-014..017 | ADR-005 |
| M-STORE | HIS, MEET-015, TRN-010 | ADR-005 |
| M-MEMO | MEMO (including the MEMO-013 fallback) | ADR-004 |
| M-GLO | GLO | ADR-005 |
| M-EXPORT | EXP | ADR-001 (`docx` library) |
| M-SETTINGS | CFG | ADR-005, ADR-007 |
| M-UPDATE | SYS-002..005, 009 | ADR-006 |
| UI | DSP, MEET (screens), SYS-006..008 | ADR-001 |

## 5. Estimated operating cost (TBD-05)

Revised in v1.3. Prices looked up on soniox.com/pricing on 2026-12-07; reconfirm with the invoice after the first month of use.

| Item | Unit price | Estimated consumption | Example: 20 meeting hours / month |
|---|---|---|---|
| Soniox recognition (includes speaker, language identification) | $2 / 1 million audio tokens (~30,000 tokens/hour) + $4 / 1 million text tokens (~15,000 tokens/hour) = **$0.12/hour** | 1 meeting hour = 1 audio hour per source; "Cả hai" (Both) mode = 2 streams | $2.4 (one source) / $4.8 (both) |
| Soniox in-stream translation | Billed per output text token (the pricing page contradicts itself) | BA estimate **~$0.06/hour** | ~$1.2 / ~$2.4 |
| Claude Code (check + memo) | Included in the existing Claude plan | ~100–180 check batches/hour + 1 memo | Depends on plan quota; measured in C17 |

**Conclusion:** about **$0.18 per meeting hour per audio source** (estimate), i.e. ~$3.6/month for 20 hours of meetings with one source, ~$7.2 with "Cả hai" (Both) mode. Soniox is prepaid (top-up or auto top-up), no monthly fee, no free credit seen for API accounts. The app should show the number of hours used in the month (proposed addition in C05, not yet in the SRS).
