# Manual test log

Record manual test results per chunk (see the AT-Cxx criteria in [implementation-plan.md](implementation-plan.md)). Test recording audio files live in the app's data folder on the machine and are **not** pushed to git.

## C01: Cross-platform audio capture

### How to test

1. Run the app:
   - **Linux:** run `npm run dev`.
   - **Windows / macOS:** run `npm run dist:dir`, then open the app in the `release/` folder. On macOS, test with the packaged build: when running `npm run dev`, permissions and Info.plist keys come from Terminal, not from the app.
2. Click **Kiểm tra âm thanh (tạm)** (Audio check (temporary)).
3. Run each case below. To listen back, click **Ghi thử 10 giây** (10-second test recording), then **Mở thư mục bản ghi** (Open recordings folder).

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| T1 | List microphones (FR-AUD-001) | Select "Micro", open the device list | All plugged-in microphones are shown, with readable names |
| T2 | Microphone capture | Select "Micro", "Bắt đầu thu" (Start recording), speak | The microphone level meter moves with the voice; the `…-mic.wav` file is clearly audible |
| T3 | System audio (FR-AUD-002) | Select "Âm thanh hệ thống" (System audio), play YouTube | The system level meter moves; the `…-system.wav` file clearly has the YouTube sound |
| T4 | Meeting apps (NFR-COMP-002) | Like T3, but listen to a Zoom / Teams / Google Meet call (desktop and browser versions) | The other party is clearly audible |
| T5 | Both (FR-AUD-003) | Select "Cả hai" (Both), wear headphones, speak while playing YouTube | 2 separate files: the microphone file has only your voice, the system file only YouTube |
| T6 | Permission denied (FR-AUD-007) | macOS: turn off the Microphone / Screen & System Audio Recording permission for the app. Windows: turn off the microphone permission in Privacy | Recording does not start; permission instructions for the correct OS are shown |
| T7 | Unplug microphone | While recording, unplug the USB microphone / headset | A microphone-disconnected warning is shown |

### Results

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu, PulseAudio, Electron 45.6.1 (automated run by AI) | T3 | Pass | Played a 440 Hz beep with `paplay`. The system file had RMS 0.09–0.16 during playback |
| 2026-12-07 | Ubuntu (automated run by AI) | T5 | Pass | 2 separate files of 3.0 seconds. The beep is only in the system file; microphone file ~0.001 (using headphones) |
| 2026-12-07 | Ubuntu (automated run by AI) | Monitor warning | Pass | With the machine's monitor at 8% (−66 dB) the app warns; clicking "Đặt về 100%" (Set to 100%) clears the warning. Restored to 8% after the test |
| 2026-12-07 | E2E (Chromium fake microphone) | T2 | Pass | Level present; recording 1 second produces exactly 32,044 bytes (16 kHz mono 16-bit) |
| | Ubuntu (user) | T1, T2, T4, T7 | Not tested | |
| | Windows 10/11 | T1–T7 | Not tested | Needs a real machine (virtual machines usually have no system audio) |
| | macOS 14.2+ | T1–T7 | Not tested | If T3 produces no sound: check the "Screen & System Audio Recording" permission |
| | macOS 13–14.1 | T3 | Not tested | May not work; in that case a Swift helper has to be written (ADR-002) |

## C04: Encrypted storage

The automated part (unit + E2E) runs in `npm test` and `npm run test:e2e`. Manual testing is only needed for each OS's real keystore, because the automated tests use a fake keystore.

### How to test

Open the app (the `npm run dev` build or the packaged build), then close it. Data folder:
- Windows: `%APPDATA%\translate-app\data\`
- macOS: `~/Library/Application Support/translate-app/data/`
- Linux: `~/.config/translate-app/data/`

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| S1 | Create encrypted database (NFR-SEC-001) | Open the app for the first time | `app.db` and `db.key` exist. The first 16 bytes of `app.db` are not the text "SQLite format 3" |
| S2 | Reopen | Close, then open the app | No error. macOS may ask for Keychain permission once: choose "Always Allow" |
| S3 | Move to another account (NFR-SEC-001) | Copy the `data` folder to another OS account (or another machine), open the app there | The app cannot read the old data (shown in the log as `storage:key-unreadable`; the error screen is done in C15) |

### Results

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu GNOME, Electron 45.6.1 (automated run by AI) | S1 | Pass | `safeStorage` uses `gnome_libsecret`. The packaged build (`electron-builder --dir`) creates an encrypted `app.db` |
| 2026-12-07 | Unit test (fake keystore) | S3, sudden shutdown | Pass | Copied to another "account" → `key-unreadable`; kill -9 while writing 200 sentences → reopens, no fully written sentences lost |
| | Windows 10/11 | S1–S3 | Not tested | DPAPI |
| | macOS | S1–S3 | Not tested | Keychain; an unsigned build may ask for permission after every rebuild |

## C05: Settings, Soniox key, Claude Code

The automated part (unit + E2E) uses a fake key checker and a fake Claude Code. Manual testing is for trying the real Soniox and Claude Code. The key check only calls `GET https://api.soniox.com/v1/models` and sends no audio.

### How to test

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| K1 | Valid key (FR-CFG-001, 003) | "Cài đặt" (Settings) → paste a real Soniox key → "Kiểm tra và lưu" (Check and save) | "Key hợp lệ, đã lưu." (Key valid, saved.); only the last 4 characters are visible; the "Trước khi họp" (Before the meeting) screen allows clicking "Bắt đầu" (Start) |
| K2 | Invalid key (FR-CFG-002) | Change 1 character of the key, then save | Reports that Soniox rejected it, with code 401; the old key is kept unchanged |
| K3 | No network (FR-CFG-001) | Turn off the network, save the key | Reports "chưa kiểm tra được" (could not check yet); the key is still saved |
| K4 | Delete key (FR-CFG-004, 005) | Delete the key → "Trước khi họp" | The "Bắt đầu" button is locked, with instructions to enter a key |
| K5 | Claude Code (FR-CFG-007) | Open "Cài đặt" when installed + logged in; then `claude auth logout` → check again | First time "Sẵn sàng · bản x.y.z" (Ready · version x.y.z); second time "Chưa đăng nhập" (Not logged in) with the command `claude auth login` |
| K6 | App opened from menu/Dock (FR-CFG-007) | Open the packaged build from the application menu (not from Terminal) | Claude Code is still found (the app searches `~/.local/bin`, `/opt/homebrew/bin`...) |
| K7 | Key not in logs (NFR-SEC-002) | Run `npm run dev`, do K1–K4, check the Terminal output | No key in the output |
| K8 | Maximise / shrink window | Drag the window to full screen, then shrink it to the minimum | Boards stretch with the window; nothing breaks at the minimum size (900×600) |

### Results

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-07 | Ubuntu, automated run by AI (Fake) | K1–K5, K8 | Pass | E2E + screenshots at 900×700, 1440×900 and a wide window |
| | Linux (real key) | K1–K3, K5–K7 | Not tested | |
| | Windows 10/11 | K1–K8 | Not tested | Claude Code's npm build is `claude.cmd`; the app handles it separately |
| | macOS | K1–K8 | Not tested | K6 is important: an app opened from the Dock does not have the shell's PATH |

## C06: Create meeting

The meeting screen after clicking "Bắt đầu" (Start) is a temporary screen: no audio capture yet. Audio capture and translation are wired up in C07, the two-panel screen in C08.

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| M1 | Microphone list (FR-AUD-001) | Plug / unplug a USB microphone while on the "Cuộc họp mới" (New meeting) screen | The "Thiết bị micro" (Microphone device) list updates automatically, with device names |
| M2 | Remember last time (FR-MEET-006) | Create an EN → VI meeting, "Cả hai" (Both), select the USB microphone; end it; reopen the "Cuộc họp mới" screen | Those same choices are prefilled |
| M3 | Reminder dialog (FR-MEET-007) | Click "Bắt đầu" → "Quay lại" (Back) | No meeting is created |
| M4 | One meeting at a time (FR-MEET-017) | Start a meeting, go back to "Trước khi họp" (Before the meeting) | Only the "Mở cuộc họp đang dở" (Open the meeting in progress) button is available |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (E2E) | M2–M4 | Pass | M1 only has Chromium's fake microphone |
| | Real Windows / macOS / Linux | M1–M4 | Not tested | |

## C07: Real-time meeting pipeline

Needs a real Soniox key and real speech. The C07 meeting screen is a simple sentence list; the two-panel screen is in C08.

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| P1 | Recognition + translation (FR-TRN-001..006) | JA → VI meeting, say a few Japanese sentences into the microphone | Provisional text appears while speaking (italic, faded); finalised sentences get a Vietnamese translation within a few seconds |
| P2 | Sentence in another language (FR-TRN-009) | In the same meeting, say one Vietnamese sentence and one English sentence | Both sentences have source text and are marked "Không dịch" (Not translated) |
| P3 | Does each translation match the right sentence (ADR-004, provisional rule) | Say 3–4 short sentences back to back without pausing | Each translation sits right under its own sentence. If sentences are misaligned, record it so the rule can be tuned in C03 |
| P4 | Pause / resume (FR-MEET-009..011) | Click "Tạm dừng" (Pause), speak for 10 seconds, click "Tiếp tục" (Resume), keep speaking | While paused there are no new sentences and the OS microphone indicator is off; after "Tiếp tục", recording continues in the same meeting |
| P5 | Swap direction (FR-MEET-012) | Click "Đảo chiều dịch" (Swap translation direction), speak Vietnamese | Vietnamese sentences are translated into Japanese; old sentences stay unchanged |
| P6 | Change audio source (FR-MEET-013, FR-SPK-004) | Online meeting (Zoom/Meet playing audio), switch to "Cả hai" (Both) | The meeting is not lost; each sentence is marked Micro or Online according to its actual source |
| P7 | Speakers (FR-SPK-001, 005) | Two people take turns speaking | The two labels "Người nói 1 / 2" (Speaker 1 / 2) stay stable through a stretch of the meeting |
| P8 | Close window during meeting (FR-MEET-018) | Click the window close button during a meeting | Asks "Kết thúc cuộc họp" (End meeting) / "Hủy" (Cancel); "Hủy" keeps the meeting going |
| P9 | Network loss (provisional, completed in C09) | Turn off Wi-Fi during a meeting | Reports the connection is lost and the meeting switches to "Gián đoạn" (Interrupted); turn the network back on and click "Tiếp tục" (Resume) to listen again |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (E2E, FakeStt) | P1, P2, P4, P5, P8 (logic) | Pass | No real audio, no Soniox calls |
| | Real Windows / macOS / Linux | P1–P9 | Not tested | |

## C08: Two-panel UI

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| D1 | Two panels level (FR-DSP-001..004) | Real 10-minute meeting, both layouts | Source sentence and translation on the same row; auto-scrolls to new sentences; the current sentence is in large text readable from a distance |
| D2 | Scroll up (FR-DSP-005..007) | During a meeting, scroll up to look at old sentences | Auto-scroll stops and "Về câu mới nhất" (Back to latest sentence) appears; clicking it returns to the newest sentence and auto-scroll resumes |
| D3 | Font size, layout (FR-DSP-008, 009) | Change the font size and layout; close and reopen the app | Applied immediately, kept next time |
| D4 | Rename speakers (FR-SPK-002, 003) | Click a speaker name and set a name; change the speaker of a misattributed sentence | The new name shows on all of that person's sentences; only the changed sentence changes |
| D5 | Mark, note, copy (FR-DSP-010, 013, 014) | Click the flag; type a note, Enter; highlight text → right-click → "Sao chép" (Copy) | Marked sentences look different from regular ones; the note has a time; the copied text can be pasted |
| D6 | Long meeting (C08, ~2,000 sentences) | 2–4 hour meeting or a long fake script | Scrolling stays smooth, no stutter when new sentences arrive |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (E2E, FakeStt 200 sentences) | D2–D5 (except copying via right-click) | Pass | Virtualised list: 200 sentences render fewer than 60 rows |
| | Real Windows / macOS / Linux | D1–D6 | Not tested | |

## C19: Claude Code context check of translations

Needs Claude Code installed and logged in. Each check batch counts against your Claude plan's usage limit.

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| V1 | Runner smoke test | `npx tsx scripts/smoke-claude-runner.ts` | Prints `ok: true`; sentence 2 is corrected "ước tính" → "báo giá" |
| V2 | Check during a meeting (FR-TRN-019, NFR-PERF-005) | Real Japanese → Vietnamese meeting, 10 minutes | Sentences switch to "Đã kiểm tra" (Checked) / "Đã sửa theo ngữ cảnh" (Corrected by context) within about 30 seconds of being finalised |
| V3 | Corrected sentence (FR-TRN-020) | When there is a "Đã sửa theo ngữ cảnh" sentence | The translation cell text changes immediately, with a green outline for 5 seconds; clicking "Xem bản máy" (View machine version) shows the old version |
| V4 | Not logged in / usage limit reached (FR-TRN-021) | `claude /logout`, then hold a meeting | Reported once, the meeting keeps running, sentences stay "Dịch máy, chưa kiểm tra" (Machine translation, not checked) |
| V5 | Catch-up check (FR-TRN-022) | End the meeting while some sentences are still unchecked | After a few seconds, every translated sentence has been checked |
| V6 | Quality measurement (NT-01, NT-11) | 50-sentence Japanese → Vietnamese script | Record the check latency and the share of correct meaning compared with the machine translation |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, Claude Code 2.1.333 (run by AI) | V1 | Pass | 3.9 seconds for a 2-sentence batch; the first run failed because of the `$schema` key, fixed |
| 2026-12-08 | Ubuntu, automated run by AI (E2E, fake Claude) | V2, V3, V4, V5 (logic) | Pass | |
| | Real Windows / macOS / Linux | V2–V6 | Not tested | |

## C12: Automatic memo

Needs Claude Code installed and logged in. Each memo generation counts against your Claude plan's usage limit.

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| E1 | Real run with a 1-hour sample transcript (AT-C12, NFR-PERF-003) | `npx tsx --tsconfig tsconfig.node.json scripts/smoke-memo.ts 60` | `ok: true`, Vietnamese memo with all 4 sections, timestamps in the right format; record the time taken |
| E2 | Auto-generate on end (FR-MEMO-001, FR-TRN-022) | Real 10–15 minute meeting, mark 1–2 sentences, add 1 note, end | Moves to the Memo screen, "Đang tạo memo…" (Generating memo…), then the memo appears; the marked sentences and the note are in the memo |
| E3 | Click timestamps (FR-MEMO-007) | Click a few timestamps in the memo | The "Bản ghi" (Transcript) column scrolls to the right sentence |
| E4 | Edit and regenerate (FR-MEMO-009, 010) | Edit the memo, "Lưu" (Save); then "Tạo lại" (Regenerate) | The "Đã sửa tay" (Edited by hand) label appears; "Tạo lại" asks for confirmation, then replaces the edited version |
| E5 | No Claude Code (FR-MEMO-011, 013) | `claude /logout`, then end a meeting | Error shown; copy the prompt + transcript, paste into claude.ai, copy the result back into the paste box → it becomes the memo |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, Claude Code 2.1.333 (run by AI) | E1 | Pass | 600 sentences (~48 thousand characters) → 10.7 seconds; all 4 sections, correct timestamps. Claude assigned owners on its own when the transcript did not say who → prompt tightened |
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E, fake Claude) | E2–E5 (logic) | Pass | |
| | Real Windows / macOS / Linux | E2–E5 | Not tested | |

## C09: Error resilience: network loss, devices, translation failures

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| R1 | Short network loss (FR-TRN-012, 014, 015) | During a real meeting, turn off Wi-Fi for 2 minutes while still speaking, then turn it back on | Reports "Mất kết nối…" (Connection lost…) with the duration being buffered; when the network returns, new sentences appear immediately and the sentences from the outage are inserted at the correct timestamps |
| R2 | Network loss over 10 minutes (FR-TRN-017) | Turn off the network for 12 minutes | After 10 minutes, reports that it has stopped buffering audio; when the network returns, only sentences from the first 10 minutes exist and the rest is a gap |
| R3 | End while offline (FR-TRN-016) | Turn off the network, speak for 1 minute, end the meeting, then turn the network on | The Memo screen shows "Đang tạo memo…" (Generating memo…); when the network returns, catch-up translation and catch-up check run before the memo appears |
| R4 | Unplug microphone (FR-AUD-006) | During a meeting with a USB microphone / headset, unplug it | "Gián đoạn" (Interrupted), error shown, the microphone picker opens automatically; choose another microphone, "Áp dụng" (Apply), "Tiếp tục" (Resume) → listening again, old sentences intact |
| R5 | 30 seconds of silence (FR-AUD-005) | Mute the microphone for 30 seconds | Warning "Không nghe thấy âm thanh…" (No audio heard…), the meeting keeps running; speaking again clears the warning |
| R6 | Invalid key / usage limit reached (FR-CFG-006) | Change the Soniox key to an invalid one in "Cài đặt" (Settings), then start a meeting | Reports "Soniox từ chối key…" (Soniox rejected the key…) with guidance to check the account |
| R7 | Duplicate sentences microphone – speaker (ADR-002) | Online meeting using external speakers, source "Cả hai" (Both) | Sentences spoken by the other party appear only once (source Online) |
| R8 | "Chưa dịch" (Not yet translated) sentences (FR-TRN-011) | When there is a "Chưa dịch" sentence (usually during network loss / pausing mid-sentence) | A few seconds later Claude Code retranslates it; the sentence gets a translation and "Đã kiểm tra" (Checked) |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E, Fake) | R1–R8 (logic) | Pass | Unit: a 2-minute outage keeps all sentences at the correct timestamps; a 12-minute outage leaves a gap at 605–725 seconds; temporary audio is deleted |
| | Real Windows / macOS / Linux | R1–R8 | Not tested | |

## C13: History and transcript editing

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| H1 | List (FR-HIS-001) | After a few real meetings, open "Lịch sử" (History) | Newest first; shows name, client, start time, duration, languages, status, and whether there is a memo |
| H2 | Search (FR-HIS-002, 003) | Type keywords in Vietnamese without diacritics and in Japanese; filter by client and date range | The right meetings appear; if none, "Không tìm thấy cuộc họp phù hợp." (No matching meetings found.) |
| H3 | Edit sentence, retranslate (FR-HIS-005..007) | Open the details, edit the source text of a sentence, choose "Lưu và dịch lại" (Save and retranslate) | The sentence has the "Đã sửa" (Edited) label and a new translation from Claude Code |
| H4 | Memo uses edited content (FR-MEMO-008) | Edit the translation of an important sentence, Memo tab → "Tạo lại" (Regenerate) | The new memo uses the edited content |
| H5 | Delete (FR-HIS-010, 012) | Select several meetings → "Xóa" (Delete); try with a meeting in progress | Confirm, then permanently deleted; a meeting in progress cannot be selected |
| H6 | Interrupted meeting (FR-HIS-011) | Close the app during a meeting (clicking "Hủy" (Cancel) in the prompt won't close it, use kill), reopen, go to "Lịch sử" | The "Gián đoạn" (Interrupted) row has "Tiếp tục họp" (Resume meeting) / "Kết thúc" (End) |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E, Fake) | H1–H5 | Pass | |
| | Real Windows / macOS / Linux | H1–H6 | Not tested | |

## C14: Word export

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| W1 | Open with Word (Windows / macOS) | Export a Japanese → Vietnamese meeting with important sentences and notes, open it in Microsoft Word | Japanese text and Vietnamese with diacritics display correctly; important sentences stand out; notes are in the right place |
| W2 | Open with LibreOffice | Like W1 with LibreOffice | Like W1 |
| W3 | Save to a location without write permission (FR-EXP-006) | Choose a system folder / read-only drive | Error shown, "Chọn nơi khác" (Choose another location) button |
| W4 | Default file name (FR-EXP-002) | Meeting name containing `/ : ?` | File name = meeting name (forbidden characters replaced by spaces) + date |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, LibreOffice (run by AI) | W2 | Pass | Sample file converted to PDF with `soffice --headless`: Vietnamese, Japanese, important-sentence highlighting and note rows display correctly |
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E) | W3, W4 (logic) | Pass | |
| | Windows / macOS (Word) | W1, W3 | Not tested | |

## C10: Glossary

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| G1 | Terms translated correctly (NFR-ACC-005, NT-04) | Create a glossary set with 10–20 project terms (e.g. 見積 → báo giá), choose the set when creating the meeting, read a script containing those words | Translations use exactly the entered translations (target 100%) |
| G2 | Edit the glossary during a meeting (FR-GLO-008) | During a meeting, add a term to the set in use | Sentences spoken afterwards use the new term (the recognition session reopens, taking ~1 second) |
| G3 | Excel import / export with real Excel | Download the template file, fill it in with Excel / LibreOffice, import; export, then reopen | Imported correctly; error rows are listed; the exported file opens and matches the template |
| G4 | Add from highlighted text (FR-GLO-013) | Highlight a Japanese word in the transcript, right-click → "Thêm vào từ điển" (Add to glossary) | The add-term dialog is prefilled with the word and language |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E) | G3, G4 (logic) | Pass | Importing a file with 3 error rows reports exactly 3 rows; exported, then re-imported the same data |
| | Real meeting with Soniox | G1, G2 | Not tested | Needs a Soniox key, costs money |

## C11: Always-on-top mini window

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| S1 | Floats over full-screen Zoom (Windows) | During a meeting, turn on "Cửa sổ nhỏ" (Mini window), open Zoom / Teams in full screen | The mini window stays on top, text keeps updating |
| S2 | Like S1 on macOS (including a separate full-screen Space) | Like S1 | Like S1 (`screen-saver` level, shown on every Space) |
| S3 | Like S1 on Linux (GNOME / KDE) | Like S1 | Like S1; record it if the window manager blocks it |
| S4 | Drag, resize the window | Drag the head, drag a corner | Moves / resizes; buttons do not get dragged along |
| S5 | Close the mini window (FR-DSP-012) | Click "Mở lại cửa sổ lớn" (Reopen the large window) | The main window reappears, the meeting runs continuously, no sentences lost |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (E2E) | S5 (logic), always on top | Pass | One `isAlwaysOnTop` window; when closed, the meeting stays "Đang họp" (In meeting) and the sentence count keeps rising |
| | Real Windows / macOS / Linux | S1–S4 | Not tested | |

## C15: Device check and interrupted meeting recovery

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| K1 | Connections and accounts (FR-SYS-007) | "Kiểm tra thiết bị" (Device check) → "Kiểm tra" (Check); retry with Wi-Fi off | With network: all 3 items correct; offline: "Không có mạng" (No network) / "Không kết nối được Soniox" (Cannot connect to Soniox) |
| K2 | Test recording + test recognition (FR-SYS-006) | Say a few sentences in Vietnamese / Japanese; try "Âm thanh máy" (Computer audio) while playing a video | Level shown, recognised text correct; stops automatically after 20 seconds |
| K3 | Sudden shutdown (FR-MEET-016) | During a meeting, kill the app via Task Manager / `kill -9` / pulling the power, then reopen | The "Có cuộc họp bị gián đoạn" (A meeting was interrupted) dialog; "Tiếp tục" (Resume) continues recording into the same meeting, losing at most the last ~10 seconds |
| K4 | "Kết thúc và lưu" (End and save) / "Để sau" (Later) | Like K3, choose each button | "Kết thúc" → Memo screen; "Để sau" → the meeting is in "Lịch sử" (History) with status "Gián đoạn" (Interrupted) |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E, Fake) | K1–K4 (logic) | Pass | E2E kills the process with SIGKILL, then reopens |
| | Real Windows / macOS / Linux | K1–K4 | Not tested | |

## C16: Packaging, updates, uninstall

Installation guide for each OS: [docs/install/](install/README.md). Release: [docs/install/release.md](install/release.md).

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| B1 | Fresh install on Windows 10 / 11 | Follow [install/windows.md](install/windows.md) | Installs (via SmartScreen), the app opens, "Dịch họp" (Meeting Translator) shortcut |
| B2 | Fresh install on macOS (arm64, and Intel if available) | Follow [install/macos.md](install/macos.md) | Opens after the "Vẫn mở" (Open Anyway) step; asks for microphone / system audio permission |
| B3 | Fresh install on Ubuntu 22.04 / 24.04 via .deb and AppImage | Follow [install/linux.md](install/linux.md) | Runs; the .deb pulls in `pulseaudio-utils` |
| B4 | Update (AT-C16) | Release v0.1.0, install it; release v0.1.1; open app v0.1.0 | Reports the new version; Windows / Linux download and restart as v0.1.1; macOS opens the download page; data intact |
| B5 | No update during a meeting (FR-SYS-004) | During a meeting, go to "Cài đặt" (Settings) and click "Tải" (Download) / "Khởi động lại" (Restart) | Reports that the meeting must be ended first |
| B6 | Windows uninstall asks about deleting data (FR-SYS-009) | Uninstall, choose "Có" (Yes) / "Không" (No) | Yes: `%APPDATA%\translate-app` is removed; No: reinstalling shows the old data |
| B7 | Delete all data (macOS / Linux, TBD-13) | "Cài đặt" → "Xóa toàn bộ dữ liệu" (Delete all data) | The app restarts as if freshly installed |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu 22.04 (run by AI) | B3 (build + run the packaged build) | Pass | `npm run dist:linux` produced a 150 MB AppImage and a 116 MB deb; ran the `linux-unpacked` build with Playwright: it opens, the encrypted database is created in `~/.config/translate-app`, the real Claude Code is detected. The .deb has not been installed into the system yet (needs sudo) |
| 2026-12-08 | Ubuntu, automated run by AI (unit + E2E, fake updater) | B4, B5 (logic) | Pass | |
| 2026-12-08 | Ubuntu 22.04 + Docker `electronuserland/builder:wine` (run by AI) | Build the Windows installer | Pass | `npm run dist:win` produced `translate-app-0.1.0-win-x64.exe` 136 MB (NSIS), with the SQLite module `win32-x64.node` outside asar. Not yet tried on Windows |
| | Windows / macOS (installers from GitHub Actions) | B1, B2, B4, B6 | Not tested | Needs the repo pushed to GitHub and a tag created |

## C17: Non-functional testing

| ID | Test case | Steps | Expected result |
|---|---|---|---|
| N1 | Shortened soak (NFR-CAP-001) | `npm run soak` (fake Soniox / Claude, ~2,400 sentences in ~2 minutes) | All sentences present, UI responsive, memo generated, no sentence left "chưa kiểm tra" (not checked) |
| N2 | Real 4-hour soak (NFR-CAP-001, PERF-002, PERF-004) | Play back a 4-hour audio recording (or a real long meeting) on the installed build, open Task Manager / Activity Monitor | No hangs; average CPU ≤ 15%, RAM ≤ 600 MB; translations still ≤ 3 seconds |
| N3 | Audio matrix (NFR-COMP-002) | Each OS × Zoom / Teams / Google Meet (desktop and browser), source "Âm thanh máy" (Computer audio) | Text and translations appear |
| N4 | Accuracy (NFR-ACC-001..005) | Real meeting sample set (TBD-02), scored by a bilingual person | ≥ 90% of sentences correct in meaning after checking; terms 100% correct |
| N5 | Context check in time (NFR-PERF-005) | Real 30-minute meeting with Claude Code | ≥ 90% of sentences checked within 30 seconds |
| N6 | Logs contain no content / keys (NFR-OBS-001) | Unit `nfr-audit.test.ts` + inspect stderr during a real meeting | Only event codes |
| N7 | Vietnamese UI text (FR-SYS-008) | Unit `nfr-audit.test.ts` + inspect each screen | No hard-coded / English text remains |

| Date | OS / machine | Case | Result | Notes |
|---|---|---|---|---|
| 2026-12-08 | Ubuntu, automated run by AI | N6, N7 | Pass | Found and fixed 3 hard-coded language codes on the "Trước khi họp" (Before the meeting) screen |
| 2026-12-08 | Ubuntu 22.04, run from source (run by AI) | N1 | Pass (RAM needs re-measuring) | 2,400 sentences in 122 seconds: all sentences present, scroll to top 49 ms, memo 0.2 seconds (fake Claude), 0 unchecked sentences. Total CPU across all processes ~5%. Total working set of all Electron processes 729 MB at start → 872 MB at the end (steady growth, no leak seen); this figure double-counts shared memory, so **NFR-PERF-004 (≤ 600 MB) cannot be concluded yet**: re-measure in N2 on the installed build |

