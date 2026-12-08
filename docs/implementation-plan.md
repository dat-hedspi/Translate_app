# Chunk-based implementation plan (for AI vibe coding)

> Version: 1.2 · Date: 2026-12-07 · Input: [srs.md](srs.md) v1.3, [architecture.md](architecture.md), [use-cases.md](use-cases.md)
> Team: one person + AI (Claude Code). Goal: get a build usable in real meetings as early as possible, then complete the features.
> Each chunk is one assignment handed to the AI. A chunk ends with green tests and one commit. `AT-Cxx` codes are the chunk's acceptance test suite; `NT-xx` are non-functional tests (section 5). The RTM's Plan ref / Test ref columns point to these codes.

## 1. Roadmap and milestones

| Milestone | Chunks | Outcome | Milestone exit criteria |
|---|---|---|---|
| **M0: Technical de-risking** | C00 → C01 → C02 → C03 | Confirmed that system audio can be captured and that STT and machine translation are good enough | NT-02, NT-03 pass on Linux; machine translation meaning-accuracy rate available (NT-01 finalised in C19); C01 works on Windows and macOS. If not met → see section 4 |
| **M1: Usable in real meetings** | C04 → C05 → C06 → C07 → C08 → C19 → C12 | Create a meeting, view both panes in realtime, Claude performs a context check of translations, storage, automatic memo | Trial run in 1 real meeting on your machine |
| **M2: Feature complete** | C09 → C13 → C14 → C10 → C11 → C15 | Resilience to network loss, history, Word export, glossary, mini window, device check | All of AT-C04..C15 green |
| **M3: Release on 3 OSes** | C16 → C17 → C18 | Installers for 3 OSes, auto-update, NFRs met, stable in real use | NT-01..NT-11 pass; 3–5 real meetings with no blocking bugs |

Value-first ordering: the context check (C19) and memo (C12) are pulled into M1 because they are what delivers accuracy (B6) and the reason to use the app after a meeting. C19 builds the background Claude Code runner that C12 reuses.

```mermaid
gantt
    dateFormat  X
    axisFormat  %d
    title Estimated effort (your person-days, ±30%)
    section M0 Risk
    C00 Project setup      :c00, 0, 1
    C01 Audio on 3 OSes    :c01, after c00, 3
    C02 STT PoC            :c02, after c01, 2
    C03 Realtime translation :c03, after c02, 2
    section M1 Usable
    C04 Storage            :c04, after c03, 1
    C05 Settings/key       :c05, after c04, 1
    C06 Create meeting     :c06, after c05, 1
    C07 Realtime pipeline  :c07, after c06, 2
    C08 Two-pane UI        :c08, after c07, 2
    C19 Context check      :c19, after c08, 2
    C12 Memo               :c12, after c19, 1
    section M2 Feature complete
    C09 Resilience         :c09, after c12, 2
    C13 History, editing   :c13, after c09, 2
    C14 Word export        :c14, after c13, 1
    C10 Glossary           :c10, after c14, 2
    C11 Mini window        :c11, after c10, 1
    C15 Device check       :c15, after c11, 1
    section M3 Release
    C16 Packaging, updates :c16, after c15, 2
    C17 NFR testing        :c17, after c16, 2
    C18 Real use           :c18, after c17, 3
```

**Total estimate: about 34 person-days (±30%)** of your time, including review and manual testing. Full-time that is about 7 weeks; evenings/weekends about 3–4 months. This is a rough order-of-magnitude (ROM) estimate, not yet run through `myself-pm-estimate`.

## 2. How to hand a chunk to the AI

Template prompt, used for every chunk (replace `Cxx`):

```
Read CLAUDE.md, docs/architecture.md and chunk Cxx in docs/implementation-plan.md.
Work only within the scope of Cxx. Read the FRs/NFRs listed in docs/srs.md before coding.
Write tests first for each AT-Cxx criterion, then code until
`npm run typecheck && npm run lint && npm test` is clean.
Finally: summarise what was done, which FRs are satisfied, what I need to test manually, and commit.
```

The `myself-dev-all` pipeline (analyse → design → code → review) can be used for large chunks (C07, C09, C12). Small chunks are handed over directly with the prompt above.

**UI: use impeccable** (requested by the user on 2026-12-07). The `impeccable` skill is installed in the project at `.github/skills/impeccable/SKILL.md`. Claude Code reads this file directly and follows it.
- **Chunks with UI:** C05 (Settings), C06 (create meeting), C08 (two panes), C19 (display of corrected sentences), C12 (memo view), C13 (history), C10 (glossary), C11 (mini window), C15 (device check, recovery). The C01 audio debug screen is temporary and needs no design.
- **The first time, in C05, before coding the UI:**
  - run `impeccable init` to create `PRODUCT.md` (product, users, meeting context);
  - settle the design direction for the whole app (`new-work`, the visual world part) and record it in `DESIGN.md`: colours, type, spacing, tokens.
  - These two files are shared by every later UI chunk.
- **Every chunk with UI:**
  - design screens with impeccable, in **Operate** mode (a working app, prioritising readability during a meeting);
  - read `reference/craft-floor.md` before changing the UI;
  - look at real screenshots (Playwright captures the Electron window) before finishing;
  - run `audit` and `polish` at the end of the chunk.
- **Project rules still apply:** 100% Vietnamese text in `vi.json`, the renderer makes no network calls. Fonts and assets are bundled with the app, not loaded from a CDN.

**Costs during development and use:**
- Coding with Claude Code on your Claude plan (login or `claude setup-token`).
- The app does not use the Claude API. The context check and memo call the Claude Code CLI logged in on the machine, counted against the plan quota.
- All tests use `FakeSttProvider` / `FakeTranslator` / `FakeClaudeCodeRunner`, no real services are called.
- Soniox recognition + translation is pay-as-you-go (~$0.12–0.18/audio hour, see architecture §5). Only C02, C03, C17, C18 and real use cost money.

## 3. Chunk list

### C00: Project setup
- **Goal:** a working Electron + Vite + React + TypeScript skeleton, with CI.
- **Requirements:** FR-SYS-008 (Vietnamese i18n framework); foundation for all FRs.
- **Tasks:**
  - Create the directory structure per architecture §3.
  - Enable TS strict; ESLint + Prettier; Vitest; Playwright-Electron.
  - Create `ipc-contract.ts` with one sample channel; preload uses contextBridge.
  - Configure electron-builder (no code signing yet).
  - GitHub Actions: typecheck, lint, test, build on ubuntu/windows/macos.
  - Write the project CLAUDE.md if missing (already present in the root directory).
- **AT-C00:** `npm run dev` opens a window with a Vietnamese title; 1 sample unit test + 1 sample E2E test green; CI green on 3 OSes.
- **Estimate:** 1 day.

### C01: Cross-platform audio capture (highest-risk spike)
- **Goal:** obtain PCM 16 kHz mono from the microphone, system audio, and both, on 3 OSes.
- **Requirements:** FR-AUD-001, 002, 003, 004, 007; NFR-COMP-001, NFR-COMP-002 (audio capture part).
- **Tasks:**
  - `AudioSource` interface (start/stop/onFrame/onLevel/onDeviceLost).
  - Microphone via getUserMedia + AudioWorklet.
  - System audio per the ADR-002 table: Linux first (dev machine), then Windows, then macOS. If Electron cannot capture on macOS, write a Swift ScreenCaptureKit helper.
  - Temporary debug screen: device selection, level meter, a button that records 10 seconds to a WAV file for playback.
  - Detect missing microphone / Screen Recording permission and show instructions (FR-AUD-007).
- **AT-C01:**
  - Unit: resampling 48k → 16k yields the correct length.
  - Manual test on each OS: microphone audio is recorded; YouTube/Zoom playback is recorded; "cả hai" (both) mode produces 2 separate streams; denying permission shows instructions.
  - Record the results in `docs/test-log.md`.
- **Notes for the AI:**
  - Audio cannot be tested without real Windows/macOS machines. You need to borrow or use real machines; virtual machines usually have no system audio.
  - This chunk lets the AI try several approaches; the final decision is recorded in ADR-002.
- **Estimate:** 3 days (may run longer if macOS is difficult).

### C02: Speech recognition PoC + measurement suite
- **Goal:** choose the STT provider based on data.
- **Requirements:** FR-TRN-001..004, FR-SPK-001, 005, FR-TRN-013 (confidence), FR-TRN-009 (language identification); NFR-ACC-003, NFR-ACC-004, NFR-PERF-001, NFR-SEC-004.
- **Tasks** (revised v1.2: research showed Azure F0 does not meet the requirements, the user chose Soniox, USER-P4-7):
  - `SttProvider` interface (ADR-003); `FakeSttProvider` reads a JSON script.
  - `SonioxSttProvider` (WebSocket, `stt-rt-v6`, language identification, speaker diarization, `context.terms`, translation can be toggled) + `SonioxSegmenter` assembling tokens into sentences.
  - `scripts/eval-stt.ts`: runs sample WAV files + reference transcripts → CER/WER, speaker accuracy, language identification, first-word latency; `--probe` tests the key and 2 concurrent sessions. `scripts/make-stt-sample.ts` stitches short recordings into a sample conversation with reference timings.
  - Prepare the sample set per the proposed TBD-02. Sample audio is not committed to git (`tests/fixtures/stt/` is gitignored).
  - Read the provider's data terms and record the conclusion in ADR-003 (CON-03).
  - Record costs in architecture §5.
- **AT-C02:**
  - Unit: FakeStt emits the correct partial → final sequence; SonioxSegmenter, SonioxSttProvider (fake socket), CER/WER / speaker measurement.
  - Report `docs/poc-stt.md` with a data table and the provider selection conclusion.
- **NT-02:** meets the proposed TBD-04 thresholds; if not, record the measured figures and decide.
- **Estimate:** 2 days.

### C03: Aligning Soniox translations by sentence + translation measurement suite
- **Goal:** every final sentence has a translation within ≤ 3 seconds, with the glossary applied correctly.
- **Requirements:** FR-TRN-005, 006, 008, 009; NFR-PERF-002, NFR-SEC-004.
- **Tasks** (revised v1.2):
  - Read the real-run results of C02 with `--translate` (`tests/fixtures/stt/out/*.result.json`) to learn the order of translation tokens relative to the source text; choose the rule for aligning translations to each sentence and record it in ADR-004.
  - Module M-MT: receives `SttEvent` (sentence + translation), emits `{segmentId, translation, final}`; sentences outside the language pair get "Không dịch (khác ngôn ngữ nguồn)" (Not translated (different source language)) (FR-TRN-009).
  - Glossary via `context.translation_terms` (FR-TRN-008).
  - `Translator` interface + `FakeTranslator` (for tests and for the Azure Translator fallback; the Azure implementation is not written unless needed).
  - `scripts/eval-mt.ts`: exports a scoring CSV (source, translation, a "đúng ý / sai nhẹ / sai ý" (correct meaning / minor error / wrong meaning) column) for a rater to fill in. This is the **machine translation** rate, report only.
  - Measure the time from end of sentence to translation available (extending `eval-stt`).
- **AT-C03:**
  - Unit: translations are aligned to the correct sentence for token scenarios recorded from real data; sentences outside the language pair have no translation (FR-TRN-009).
  - Glossary terms appear correctly in `translation_terms` of the configuration sent to Soniox.
- **NT-03:** ≥ 90% of sentences ≤ 3 seconds. Write `docs/poc-mt.md` with the machine translation meaning-accuracy rate and the measured cost/hour.
- **Estimate:** 1.5 days.

### C04: Encrypted storage
- **Goal:** encrypted SQLite database, repositories, each sentence written immediately.
- **Requirements:** FR-MEET-015, FR-TRN-010; NFR-SEC-001, NFR-REL-001.
- **Tasks:**
  - `better-sqlite3-multiple-ciphers`, WAL; key wrapped with `safeStorage`.
  - Migration v1 per the ADR-005 schema; FTS5 for segments/notes/memos.
  - Typed repositories for every table.
- **AT-C04:**
  - Unit: CRUD for each repository.
  - Copy the DB file to another directory and open it with a different key → cannot be read.
  - Kill the process mid-write → reopen, ≤ 1 sentence lost.
- **Estimate:** 1 day.

### C05: Settings, Soniox key, Claude Code status
- **Goal:** enter and verify the Soniox key; know whether Claude Code is ready.
- **Requirements:** FR-CFG-001..005, FR-CFG-007; NFR-SEC-002, NFR-SEC-004.
- **Tasks:**
  - Settings screen: Soniox key, verified with a short session, displayed masked except the last 4 characters.
  - "Claude Code" section: installed / logged-in status (uses the M-CCRUNNER checker; if C19 is not done yet, temporarily check with the version command); reminder to turn off the setting that allows data to be used to improve models.
  - Show audio hours used in the month and estimated cost (proposal, not yet in the SRS; can be dropped for speed).
  - Block starting a meeting when the Soniox key is missing; if Claude Code is missing, only warn.
- **AT-C05:**
  - Unit: an invalid key is not saved; the saved key is encrypted; it does not appear in logs.
  - E2E: no Soniox key → the Bắt đầu (Start) button is blocked with instructions; no Claude Code → can still start, with a warning.
- **Estimate:** 1 day.

### C06: Create meeting screen
- **Requirements:** FR-MEET-001..007, FR-MEET-017, FR-GLO-006, FR-GLO-007 (glossary selection; glossary management in C10), FR-AUD-001 (device selection UI).
- **Tasks:**
  - Form: default name is the date and time; customer, participants, topic; source/target; audio source; device; glossaries.
  - Remember the previous values; the first time, default to Japanese → Vietnamese.
  - Recording notice reminder dialog.
- **AT-C06:**
  - Unit/E2E: source = target is blocked; previous values prefilled; cancelling in the reminder dialog does not start; cannot create a meeting while one has not ended.
- **Estimate:** 1 day.

### C07: Realtime meeting pipeline and state machine
- **Goal:** wire audio → STT → translation → storage → UI events; manage meeting state.
- **Requirements:** FR-MEET-008..014, FR-MEET-018, FR-TRN-001..006, FR-TRN-008..010 (integration), FR-TRN-013, FR-SPK-001, 004, 005, FR-GLO-008; NFR-PERF-002.
- **Tasks:**
  - `MeetingSession`: state machine In progress ⇄ Paused → Ended, plus Interrupted.
  - Pausing stops sending audio.
  - Reversing the translation direction: record an event; subsequent sentences use the new direction.
  - Changing the audio source does not interrupt the meeting.
  - Ending requires confirmation; closing the window during a meeting asks again.
  - Editing the glossary during a meeting → applies to subsequent sentences.
- **AT-C07:**
  - Unit state machine: every valid/invalid state transition.
  - E2E with FakeStt + FakeTranslator: a 20-sentence script → all 20 segments in the DB, correct speaker, correct audio source, sentences in another language marked "Không dịch" (Not translated).
- **Estimate:** 2 days.

### C08: Two-pane UI
- **Requirements:** FR-DSP-001..010, FR-DSP-013, 014, 015, FR-SPK-002, 003, FR-MEET-010.
- **Tasks:**
  - Two panes synchronised by sentence row; draft text styled differently; time + speaker.
  - Auto-scroll, a "Về câu mới nhất" (Jump to latest sentence) button.
  - Font size, left-right / top-bottom layout, remembered for next time.
  - Mark as important; manual notes; copy.
  - Rename speaker (everywhere / one sentence).
  - Status "Đang nghe…" (Listening…), "Tạm dừng" (Paused).
  - Use a virtualized list so a 4-hour meeting (~2,000 sentences) stays smooth.
- **AT-C08:**
  - E2E: a 200-sentence fake script scrolls smoothly; scrolling up stops auto-scroll; renaming a speaker applies everywhere; marks and notes are saved to the DB.
- **Estimate:** 2 days.

### C19: Background Claude Code: context check of translations
- **Goal:** during the meeting, Claude checks translations in batches and fixes them directly in the translation cell.
- **Requirements:** FR-TRN-007, FR-TRN-018..022, FR-CFG-007; NFR-PERF-005, NFR-ACC-001 (post-check version), NFR-SEC-004.
- **Tasks:**
  - Read the current Claude Code documentation on non-interactive (headless) mode: JSON input/output flags, continuously running session, disabling tools, model selection. **Do not write flags from memory.**
  - `ClaudeCodeRunner` (M-CCRUNNER):
    - check installation and login;
    - send a prompt and receive JSON, with a timeout and schema validation via zod;
    - run in an empty temporary directory, with tools disallowed;
    - detect quota exhausted / not logged in.
  - `FakeClaudeCodeRunner`: returns predefined JSON, simulates slowness, quota exhaustion, malformed output.
  - `VerifyQueue` (M-VERIFY):
    - batch unchecked sentences every 20 seconds / 8 sentences;
    - assemble context (topic, glossary, previous 10–20 sentences);
    - apply results: "ok" marks the sentence "Đã kiểm tra" (Checked); "fixed" replaces the translation in the DB and pushes a UI update event.
  - UI:
    - per-sentence status label;
    - corrected sentences have their text replaced directly in the translation cell, highlighted for 5 seconds;
    - the original machine translation can be viewed;
    - the mini window updates too.
  - Never overwrite a manually edited translation.
  - On error keep "chưa kiểm tra" (not checked) and report once. When the meeting ends, run a catch-up check on all unchecked sentences before generating the memo.
  - Add the check prompt to `src/main/prompts/verify.md`. The prompt must require:
    - leave correct sentences unchanged;
    - fix only when the meaning, a term, or honorifics / forms of address are wrong;
    - follow the glossary;
    - return exactly the JSON.
- **AT-C19:**
  - Unit with Fake: a batch of 8 sentences → exactly 8 results; a "fixed" sentence changes its text in the DB and emits a UI event.
  - Manually edited sentences are not changed.
  - Quota exhausted → all subsequent sentences stay "chưa kiểm tra" (not checked), the meeting keeps running.
  - Meeting ends → the catch-up check finishes before the memo is called.
  - One real test: a 50-sentence Japanese→Vietnamese script, measure check latency (NT-11) and usage count.
- **NT-01:** score the meaning-accuracy rate of the post-check version on the sample set, compared with the machine translation (C03).
- **Estimate:** 2 days.

### C12: Automatic memo
- **Requirements:** FR-MEMO-001..013, FR-TRN-016 (wait for catch-up translation to finish before generating the memo); NFR-PERF-003.
- **Depends on:** C19 (reuses `ClaudeCodeRunner`).
- **Tasks:**
  - `ClaudeCodeMemoGenerator` via `ClaudeCodeRunner`. Prompt in `src/main/prompts/memo.md`, requiring JSON per the schema (header, summary[], decisions[], action_items[{owner, task, due}], open_issues[]; every item with `source_times[]`), validated with zod.
  - FR-MEMO-013 fallback: a "Sao chép prompt + bản ghi" (Copy prompt + transcript) button, a field to paste the result (accepts JSON or markdown).
  - Vietnamese; empty sections show "Không có" (None); prioritise marked sentences and notes; use manually edited content.
  - Generated automatically at the end; the regenerate button shows a warning; memo editing; retry on error.
  - Clicking a timestamp → jumps to the sentence.
- **AT-C12:**
  - Unit with FakeMemo: valid schema; regeneration requires confirmation; on error the old memo is kept.
  - No Claude Code → the copy prompt button is shown; pasting the result → becomes the memo.
  - One real test with a 1-hour sample transcript, measure the time.
- **Estimate:** 1 day.
- **→ M1 milestone exit:** trial run in 1 real meeting.

### C09: Resilience: network loss, devices, failed translation
- **Requirements:** FR-TRN-011, 012, 014..017, FR-AUD-005, 006, FR-CFG-006; NFR-REL-002, NFR-SEC-005.
- **Tasks:**
  - `AudioBuffer` buffers temporarily up to 10 minutes (encrypted temporary file); catch-up translation inserted at the correct time; delete the temporary file.
  - Beyond 10 minutes, record a gap.
  - "Chưa dịch" (Not translated yet) sentences are re-translated automatically; warning after 30 seconds of silence; microphone unplugged.
  - Key rejected / quota exhausted.
  - Duplicate sentence filtering between the microphone and system audio (ADR-002).
- **AT-C09:**
  - Unit/E2E with a Fake that has a "mất mạng" (network loss) mode: 2-minute loss → all sentences present once the network is back; 12-minute loss → a gap of the correct duration; the temporary file is deleted.
  - 401 error from the provider → correct notification.
- **Estimate:** 2 days.

### C13: History and transcript editing
- **Requirements:** FR-HIS-001..012, FR-SPK-002, 003 (after the meeting), FR-DSP-010 (after the meeting).
- **Tasks:**
  - List + FTS5 search (name, customer, date range, keyword).
  - Meeting details; edit source text (asks whether to re-translate), edit translation, "đã sửa" (edited) marker.
  - Edit meeting information; bulk delete with confirmation; Interrupted status.
- **AT-C13:**
  - E2E: keyword search finds the right meeting; editing a sentence → marked "đã sửa" (edited) and a regenerated memo uses the new content; a meeting in progress cannot be deleted.
- **Estimate:** 2 days.

### C14: Word export
- **Requirements:** FR-EXP-001..007; NFR-L10N-001.
- **Tasks:**
  - `docx` library: meeting information, memo, transcript as a table (time, speaker, source, translation); important sentences in bold/highlighted; notes.
  - Font supporting Vietnamese and Japanese.
  - On file save error, choose again.
- **AT-C14:**
  - Unit: the generated file opens, and reading it back with the library yields the full sentence count.
  - Manual test: open in Word/LibreOffice, Japanese and Vietnamese text display correctly.
- **Estimate:** 1 day.

### C10: Term glossary
- **Requirements:** FR-GLO-001..005, FR-GLO-008..013; NFR-ACC-005.
- **Tasks:**
  - Manage glossaries and terms; report duplicates.
  - Excel template file (`exceljs`); import reports error rows, a wrong template imports no rows; export matches the template.
  - Select text in the transcript → add to the glossary.
  - Feed the glossary into the STT phrase list and the translation prompt.
- **AT-C10:**
  - Unit: importing a file with 3 error rows → exactly those 3 rows reported; export then re-import yields the same data.
  - Eval: terms translated 100% correctly on the sample set (NT-04).
- **Estimate:** 2 days.

### C11: Always-on-top mini window
- **Requirements:** FR-DSP-011, 012.
- **Tasks:** BrowserWindow `alwaysOnTop`, drag and drop, shows the translations of the 3 most recent sentences; toggling it does not interrupt the meeting.
- **AT-C11:** manual test with Zoom/Teams in full screen on all 3 OSes (macOS needs the `screen-saver` / `floating` level).
- **Estimate:** 1 day.

### C15: Device check and recovery of interrupted meetings
- **Requirements:** FR-SYS-006, 007, FR-MEET-016, FR-HIS-011 (app launch flow).
- **Tasks:**
  - Device Check screen (test recording, level meter, test recognition, network + key check).
  - When the app opens with an Interrupted meeting → ask Tiếp tục / Kết thúc (Continue / End).
- **AT-C15:** E2E: kill the process mid-meeting → reopening shows the prompt dialog; choosing Tiếp tục (Continue) keeps recording into the same meeting.
- **Estimate:** 1 day.

### C16: Packaging, updates, uninstall
- **Requirements:** FR-SYS-001..005, FR-SYS-009; NFR-SEC-003, NFR-COMP-001.
- **Tasks:**
  - electron-builder: NSIS, DMG (x64 + arm64), AppImage + deb.
  - `electron-updater` via GitHub Releases; no update installation during a meeting; on update failure keep the old version.
  - Ask about deleting data on uninstall (NSIS custom script; macOS/Linux: a "Xóa toàn bộ dữ liệu" (Delete all data) button in Settings, because DMG/AppImage have no uninstaller).
  - Release workflow on tag creation.
- **AT-C16:** fresh install on 3 OSes; release v0.1.1 → app v0.1.0 reports the new version and updates, data intact.
- **Notes:**
  - On macOS without code signing, auto-update may not work. Accept new-version notification + manual download, or buy an Apple Developer ID.
  - FR-SYS-009 on macOS/Linux is implemented as a button in Settings: you need to accept this deviation (TBD-13).
- **Estimate:** 2 days.

### C17: Non-functional testing and polish
- **Requirements:** NFR-CAP-001, NFR-PERF-004, NFR-PERF-005, NFR-COMP-001, 002, NFR-OBS-001, NFR-USE-001, NFR-ACC-001, 002 (rerun on the complete build).
- **Tasks:**
  - `scripts/soak.ts`: replay 4 hours of audio, measure CPU/RAM/latency over time, context check latency and Claude plan quota consumption (whether the limit is hit).
  - Compatibility matrix 3 OSes × Zoom/Teams/Meet.
  - Verify logs contain no meeting content/keys.
  - Review the Vietnamese text in the UI.
- **NT:** NT-05..NT-11 (section 5).
- **Estimate:** 2 days.

### C18: Real use (personal UAT)
- **Tasks:**
  - Use in 3–5 real meetings (with participants notified).
  - Log bugs in `docs/test-log.md`; fix blocking bugs; tune the translation/memo prompts based on real errors.
- **Done when:** no blocking bugs remain; the memo is usable with few edits.
- **Estimate:** 3 days (spread across the meeting schedule).

## 4. Risks and mitigations

| ID | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R-01 | System audio cannot be captured on macOS/Linux | Medium / High | Swift ScreenCaptureKit helper; Linux uses `parec`. Worst case: the first macOS release supports the microphone only (requires your agreement to the scope change) |
| R-02 | Vietnamese STT / speaker diarization not good enough | Medium / High | Measure Soniox with `eval-stt` in C02; try disabling endpoint detection (`--no-endpoint`) if speaker accuracy is poor; `context.terms` from the glossary; recommend a good microphone; the adapter allows switching providers |
| R-03 | Machine translation (Soniox) has many errors (Japanese honorifics, pronouns), the user misreads before Claude fixes it | Medium / Medium | Clear "chưa kiểm tra" (not checked) label; check in small batches; corrected sentences are highlighted |
| R-04 | Claude plan quota exhausted mid-way through a long meeting | Medium / Medium | Keep the machine translation, catch-up check after the meeting (FR-TRN-021, 022); measure consumption in C17; increase batch size if needed |
| R-05 | CON-03 "no retention" cannot be met with a personal account | High / Medium | TBD-12: relax CON-03 or avoid use in confidential meetings |
| R-06 | No Windows/macOS machine to test audio | Medium / High | Borrow real machines for C01, C11, C16, C17; CI only builds and runs unit tests |
| R-07 | Microphone picks up speaker output → duplicate sentences | High / Low | Headphones; echoCancellation; duplicate filtering in C09 |
| R-08 | AI-written code lacks control, bugs accumulate | Medium / Medium | Mandatory tests per chunk, Fake providers, CI, review at the end of each milestone |
| R-09 | Legal issues with recording meetings with customers (TBD-06) | Medium / High | Always notify; ask in advance with customers under NDA; do not use if the customer refuses |
| R-10 | No code signing → security warnings, macOS auto-update does not work | High / Low | Accept for personal use; buy a certificate when needed |
| R-11 | Soniox cost higher than estimated (translation price unclear, "cả hai" (both) mode doubles it) | Medium / Low (~$0.18/hour/source) | Show hours used (C05); turn off "cả hai" mode when not needed; reconcile the first month's invoice; Azure Translator fallback for translation |
| R-14 | Soniox changes its protocol / model (e.g. `stt-rt-v5` automatically switches to v6 from 2026-12-15; the `api_key` field rejected from 2027-01-15) | Medium / Medium | Wrapped in `SonioxSttProvider`; record the verified version; fake socket tests follow the documentation |
| R-12 | Claude Code changes CLI flags or behaviour after an update | Medium / Medium | Wrapped in `ClaudeCodeRunner`; tests check against the installed version; record the verified version |
| R-13 | Using the Claude plan for automated calls gets more tightly limited or the terms change | Low–Medium / Medium | Personal use only; the `Translator` / `MemoGenerator` interfaces allow switching to the Claude API when needed |

## 5. Non-functional tests (NT)

| NT | NFR | Measurement method | Threshold (provisional, per SRS v1.1) | Chunk |
|---|---|---|---|---|
| NT-01 | NFR-ACC-001, 002 | Score CSV on the TBD-02 sample set: machine translation (C03) and post-check version (C19) | Post-check version ≥ 90% of sentences with correct meaning (clear audio); machine translation and noisy room are report only | C03, C19, C17 |
| NT-02 | NFR-ACC-003, 004 | `eval-stt` | JA CER ≤ 10%, EN WER ≤ 10%, VI WER ≤ 15%; speaker correct for ≥ 85% of sentences | C02 |
| NT-03 | NFR-PERF-001, 002 | `eval-latency` | First draft text ≤ 1.5 seconds; ≥ 90% of sentences translated ≤ 3 seconds, ≥ 99% ≤ 5 seconds | C02, C03, C17 |
| NT-04 | NFR-ACC-005 | `eval-mt` with glossary | 100% of correctly recognised terms are translated correctly | C10 |
| NT-05 | NFR-CAP-001, NFR-PERF-004 | 4-hour `soak` | No hang/crash; NT-03 still passes; average CPU ≤ 15%, RAM ≤ 600 MB | C17 |
| NT-06 | NFR-REL-001, 002 | Kill the process; simulate network loss | ≤ 10 seconds lost; catch-up translation complete within 10 minutes | C04, C09 |
| NT-07 | NFR-SEC-001, 002, 003, 005, NFR-OBS-001 | Copy the DB to another machine; grep logs; check temporary files; check HTTPS connections | Unreadable; logs clean; temporary files deleted; all connections encrypted | C04, C05, C09, C16, C17 |
| NT-08 | NFR-COMP-001, 002 | Matrix 3 OSes × Zoom/Teams/Meet | Audio captured in every cell | C01, C17 |
| NT-09 | NFR-L10N-001 | Inspect the UI and the Word file | No Vietnamese/Japanese font issues | C14, C17 |
| NT-11 | NFR-PERF-005 | Measure the time from sentence finalisation to check status available | ≥ 90% of sentences ≤ 30 seconds when Claude Code is available | C19, C17 |
| NT-10 | NFR-SEC-004, NFR-PERF-003, NFR-USE-001 | Review terms; measure memo time; review the UI | Conclusion recorded; 1-hour memo ≤ 60 seconds, 4-hour ≤ 3 minutes; UI 100% Vietnamese | C02, C03, C12, C17 |
