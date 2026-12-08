# Use case specification: Real-time meeting translation app

> Source: docs/srs.md v1.2 · Updated: 2026-12-07
> Actors: **User** (an employee or interpreter who installs the app, ROLE-01/02), **Third-party services**: Soniox for recognition and translation (IF-SW-01, 02) and Claude Code running in the background on the computer (IF-SW-03, context check of translations and memo generation). The customer is only a speaker and does not operate the app.

## Use case diagrams

### During the meeting
```mermaid
graph LR
    user(["User"])
    svc(["Third-party services"])
    subgraph system["Meeting translation app"]
        uc01(("UC-01 Check devices"))
        uc02(("UC-02 Create and start a meeting"))
        uc03(("UC-03 Follow real-time translation"))
        uc04(("UC-04 Control the meeting"))
        uc05(("UC-05 Work with content during the meeting"))
        uc06(("UC-06 Handle connection loss"))
        uc07(("UC-07 End the meeting and generate the memo"))
        uc08(("UC-08 Recover an interrupted meeting"))
    end
    user --> uc01
    user --> uc02
    user --> uc03
    user --> uc04
    user --> uc05
    user --> uc07
    user --> uc08
    uc03 --> svc
    uc06 --> svc
    uc07 --> svc
    uc03 -.->|"«extend»"| uc06
```

### After the meeting and administration
```mermaid
graph LR
    user(["User"])
    svc(["Third-party services"])
    subgraph system["Meeting translation app"]
        uc09(("UC-09 Search and review"))
        uc10(("UC-10 Edit transcript and memo"))
        uc11(("UC-11 Export to Word"))
        uc12(("UC-12 Delete meetings"))
        uc13(("UC-13 Manage glossaries"))
        uc14(("UC-14 Configure API key"))
        uc15(("UC-15 Install and update the app"))
    end
    user --> uc09
    user --> uc10
    user --> uc11
    user --> uc12
    user --> uc13
    user --> uc14
    user --> uc15
    uc10 --> svc
    uc14 --> svc
    uc09 -.->|"«extend»"| uc10
```

---

### UC-01: Check devices before the meeting

- **Actors:** User (primary), Third-party services
- **Description:** The user tests the microphone, system audio and the service connections before the meeting to avoid failures midway.
- **Preconditions:** The app is installed.
- **Postconditions:** The user knows whether each item passes or not.
- **Traceability:** FR-SYS-006, FR-SYS-007, FR-AUD-001, FR-AUD-007, FR-CFG-005, FR-CFG-007

**Main flow**
1. The user opens Device check and selects the audio source and microphone device.
2. The system performs a test capture, showing the audio level and the test recognition text.
3. The system checks the Internet connection, the Soniox key and the Claude Code status (installed, logged in), and reports the result of each item.

**Exception flows**
- 2a. The operating system has not granted microphone/system audio capture permission → the system notifies the user and explains how to grant permission (FR-AUD-007).
- 3a. No network or invalid key → report the failed item and give guidance (enter key: UC-14).

### UC-02: Create and start a meeting

- **Actors:** User
- **Description:** The user sets up the meeting, selects the languages and audio source, then starts listening.
- **Preconditions:** A valid API key exists; there is no meeting that has not ended.
- **Postconditions:** The meeting is in the In progress state; the app is capturing audio, recognizing and translating.
- **Traceability:** FR-MEET-001..008, FR-MEET-017, FR-AUD-001..003, FR-AUD-007, FR-GLO-006, FR-GLO-007, FR-CFG-005

**Main flow**
1. The user chooses Create new meeting.
2. The system prefills the languages, audio source, device and glossaries from the last time; the default name is the date and time.
3. The user edits the name, enters customer/participants/topic (optional), and selects the source language, target language, audio source and glossaries.
4. The user clicks Start.
5. The system shows a reminder to inform participants that the meeting is being recorded and sent to the translation service.
6. The user confirms; the system starts listening, moves to In progress, and shows the two-pane screen ("Đang nghe…" (Listening…)).

**Alternative flows**
- 3a. The selected glossaries contain the same term with different translations → the system warns and uses the glossary selected first (FR-GLO-007).
- 5a. The user cancels at the reminder → return to step 3, not started.

**Exception flows**
- 4a. Source language is the same as target language → do not allow starting (FR-MEET-004).
- 4b. No valid API key yet → do not allow starting; guide the user to enter a key (FR-CFG-005).
- 4c. There is a meeting that has not ended (including Interrupted) → do not allow starting (FR-MEET-017).
- 4d. Microphone/system audio capture permission not yet granted → do not start; explain how to grant permission (FR-AUD-007).

### UC-03: Follow real-time translation

- **Actors:** User, Third-party services
- **Description:** During the meeting, the system shows the source text and the translation side by side, with time and speaker.
- **Preconditions:** The meeting is in the In progress state.
- **Postconditions:** Every finalized sentence is saved to the transcript.
- **Traceability:** FR-TRN-001..010, FR-TRN-013, FR-TRN-018..021, FR-SPK-001, FR-SPK-004, FR-SPK-005, FR-DSP-001..007, FR-DSP-015, FR-AUD-004, FR-AUD-005, FR-MEET-015, NFR-PERF-005

**Main flow**
1. The speaker starts speaking; the system shows interim text in the source-text pane and an interim translation in the translation pane.
2. The speaker finishes the sentence; the system finalizes the sentence, adds punctuation, and attaches the speaker label, audio source and timestamp.
3. The system translates the finalized sentence with machine translation (applying the glossaries) and shows the translation level with the source sentence, labeled "Dịch máy (chưa kiểm tra)" (Machine translation (not checked)).
4. The system saves the sentence to the transcript and auto-scrolls to the newest sentence.
5. Every 20 seconds, or when 8 sentences have accumulated, the system sends the unchecked sentences together with context (topic, glossaries, previous sentences) to Claude Code running in the background.
6. For sentences Claude confirms as correct, the system changes the label to "Đã kiểm tra" (Checked). For sentences Claude finds unreasonable, the system replaces the text directly in the translation cell (in both the mini window and the transcript), changes the label to "Đã sửa theo ngữ cảnh" (Corrected in context) and highlights the sentence for 5 seconds.
7. Repeat from step 1 until the meeting is paused or ended.

**Alternative flows**
- 2a. The sentence is not in the source language → show the source text; the translation pane shows "Không dịch (khác ngôn ngữ nguồn)" (Not translated (different from source language)) (FR-TRN-009).
- 2b. Low recognition confidence → the sentence is marked "có thể chưa chính xác" (may be inaccurate) (FR-TRN-013).
- 2c. The speaker cannot be determined → label "Không xác định" (Unknown) (FR-SPK-005).
- 4a. The user is scrolling through older sentences → do not auto-scroll; show the "Về câu mới nhất" (Jump to latest) button (FR-DSP-005, 006).
- 6a. The user wants to see the original machine translation of a corrected sentence → the system shows it (FR-TRN-020).

**Exception flows**
- 1a. Silence for more than 30 seconds → warn the user to check the audio source (FR-AUD-005).
- 3a. Translation fails or the connection is lost → UC-06.
- 5a. Claude Code is not available, not logged in, the plan quota is exhausted, or an error occurs → keep the machine translation with the label "chưa kiểm tra" (not checked), notify once, and the meeting continues; catch-up check at the end (FR-TRN-021, UC-07).

### UC-04: Control the meeting

- **Actors:** User
- **Description:** Pause, resume, reverse the translation direction, and change the audio source during the meeting.
- **Preconditions:** The meeting is in the In progress or Paused state.
- **Postconditions:** The meeting continues with the new settings; the transcript is continuous.
- **Traceability:** FR-MEET-009..013, FR-AUD-006, FR-GLO-008

**Main flow (pause / resume)**
1. The user clicks Pause; the system stops capturing and sending audio, and clearly shows the Paused state.
2. The user clicks Resume; the system continues capturing into the same meeting.

**Alternative flows**
- A1. The user clicks Reverse direction → swap source/target for the next sentences, keep earlier sentences unchanged, and record a direction-change marker (FR-MEET-012).
- A2. The user changes the audio source/device → continue recording with the new source (FR-MEET-013).
- A3. The user edits a glossary during the meeting → apply to sentences after the time of the edit (FR-GLO-008).

**Exception flows**
- E1. The microphone is unplugged → warn, allow selecting another device, and keep what has been recorded (FR-AUD-006).

### UC-05: Work with content during the meeting

- **Actors:** User
- **Description:** Mark important sentences, take manual notes, rename speakers, adjust the display, use the mini window, and copy.
- **Preconditions:** The meeting is in the In progress or Paused state.
- **Postconditions:** Marks, notes and speaker names are saved to the meeting.
- **Traceability:** FR-DSP-008..014, FR-SPK-002, FR-SPK-003

**Main flow**
1. The user marks a sentence as important; the system saves it and displays it differently from normal sentences.
2. The user enters a manual note; the system saves it with a timestamp.
3. The user renames "Người nói 1" (Speaker 1) to a real name; the system applies it to every sentence with that label.

**Alternative flows**
- 3a. The user changes the speaker label of a specific sentence → only that sentence changes (FR-SPK-003).
- A1. The user turns on the always-on-top mini window → show the translations of the 3 most recent sentences; turning it off returns to the full screen without interrupting the meeting (FR-DSP-011, 012).
- A2. The user changes the font size / layout → apply immediately and remember it for next time (FR-DSP-008, 009).
- A3. The user selects text and chooses Copy → the text goes to the clipboard (FR-DSP-014).

### UC-06: Handle connection loss during the meeting

- **Actors:** System (self-triggered), Third-party services, User (receives warnings)
- **Description:** Temporarily hold audio when the network is lost or a service fails, and translate it as catch-up when the connection returns.
- **Preconditions:** The meeting is in the In progress state.
- **Postconditions:** The transcript has no gaps (within the 10-minute limit); the temporary audio has been deleted.
- **Traceability:** FR-TRN-011, FR-TRN-012, FR-TRN-014..017, FR-CFG-006, NFR-REL-002, NFR-SEC-005

**Main flow**
1. The system detects loss of connection to the service and shows a connection-loss warning.
2. The system continues capturing and temporarily holds the audio on the computer.
3. The connection is restored; the system recognizes and translates as catch-up, inserts the sentences at the correct time positions, deletes the temporary audio, and hides the warning.

**Alternative flows**
- 1a. Only one sentence fails to translate → keep the source text, mark it "Chưa dịch" (Not translated), and retranslate automatically when the service is working (FR-TRN-011).
- 2a. Connection loss exceeds 10 minutes → warn, stop holding further audio, and record the gap with no content in the transcript (FR-TRN-017).
- 3a. The meeting has ended while temporary audio remains → process it as catch-up when a connection is available, and only then generate the memo (FR-TRN-016).

**Exception flows**
- 1b. The service rejects the key or the quota is exhausted → report the reason, advise contacting IT, and keep what has been recorded (FR-CFG-006).

### UC-07: End the meeting and generate the memo

- **Actors:** User, Claude Code running in the background
- **Description:** The user ends the meeting; the system performs a catch-up check of translations, saves, and automatically generates a Vietnamese memo.
- **Preconditions:** The meeting is in the In progress or Paused state.
- **Postconditions:** The meeting is Ended, is in history, and has a memo (or an error is reported so it can be regenerated).
- **Traceability:** FR-MEET-014, FR-MEET-018, FR-TRN-022, FR-MEMO-001..008, FR-MEMO-011, FR-MEMO-013

**Main flow**
1. The user clicks End; the system asks for confirmation.
2. The user confirms; the system stops capturing, saves the meeting, and moves it to Ended.
2b. The system performs a catch-up context check of every sentence still "chưa kiểm tra" (not checked) (FR-TRN-022).
3. The system automatically generates a Vietnamese memo using Claude Code running in the background: meeting information, Summary, Decisions, Action items (person, task, due date, or "chưa rõ" (unknown)), Open issues; it prioritizes marked sentences and notes; each point has a timestamp linking back to the source sentence.
4. The system shows the meeting details together with the memo.

**Alternative flows**
- 1a. The user closes the app window during the meeting → the system asks whether to End the meeting or Cancel closing (FR-MEET-018).
- 3a. A section of the memo has no content → write "Không có" (None) (FR-MEMO-005).

**Exception flows**
- 3b. Memo generation fails → report the error and allow retrying (FR-MEMO-011, UC-10).
- 3c. Claude Code is not available or the quota is exhausted → the system lets the user copy the prompt + transcript; the user generates the memo in another Claude application and pastes the result back in (FR-MEMO-013).

### UC-08: Recover an interrupted meeting

- **Actors:** User
- **Description:** The app or computer shuts down unexpectedly; the next time the app is opened, the user chooses to resume or end.
- **Preconditions:** There is a meeting in the Interrupted state.
- **Postconditions:** The meeting returns to In progress or Ended; at most the last 10 seconds of content are lost.
- **Traceability:** FR-MEET-015, FR-MEET-016, FR-HIS-011, NFR-REL-001

**Main flow**
1. The user opens the app; the system reports that a meeting was interrupted.
2. The user chooses Resume; the system reopens the meeting screen with the saved content and continues recording into the same meeting.

**Alternative flows**
- 2a. The user chooses End and save → as in UC-07 from step 2.
- 1a. The user dismisses the notification → the meeting remains Interrupted in History, to be handled from there later (FR-HIS-011).

### UC-09: Search and review meetings

- **Actors:** User
- **Description:** Find and open a saved meeting.
- **Preconditions:** None.
- **Postconditions:** The meeting details are displayed.
- **Traceability:** FR-HIS-001..004

**Main flow**
1. The user opens History; the system shows the list, newest first.
2. The user searches by name, customer, date range or content keyword.
3. The user opens a meeting; the system shows the information, the two-pane transcript, marked sentences, notes and memo.

**Alternative flows**
- 2a. No results → "Không tìm thấy cuộc họp phù hợp" (No matching meeting found) (FR-HIS-003).
- 3a. The meeting is Interrupted → allow Resume or End (UC-08).

### UC-10: Edit transcript and memo

- **Actors:** User, Third-party services
- **Description:** Correct misrecognized/mistranslated sentences, meeting information, speakers and the memo; regenerate the memo.
- **Preconditions:** The meeting is Ended.
- **Postconditions:** Changes are saved; manually edited sentences are marked "đã sửa" (edited).
- **Traceability:** FR-HIS-005..009, FR-MEMO-009, FR-MEMO-010, FR-MEMO-012, FR-SPK-002, FR-SPK-003, FR-GLO-013, FR-DSP-010

**Main flow**
1. The user opens a meeting (UC-09) and edits the source text of a sentence.
2. The system saves it, marks it "đã sửa", and asks whether to retranslate that sentence; the user chooses Yes and the system retranslates it.
3. The user edits the memo directly; the system saves it.

**Alternative flows**
- 1a. Edit the translation directly → save and mark "đã sửa" (FR-HIS-006, 007).
- 1b. Edit meeting information, rename speakers, mark sentences (FR-HIS-008, 009).
- 1c. Highlight a mistranslated word → Add to glossary (FR-GLO-013, UC-13).
- 3a. Choose Regenerate memo → warn that the current memo will be replaced, regenerate after confirmation, using the edited content (FR-MEMO-010, 008).
- 3b. The meeting has no memo yet → Generate memo (FR-MEMO-012).

**Exception flows**
- 2a / 3c. Retranslation or memo generation fails → report the error, keep the old content, and allow retrying (FR-MEMO-011, FR-TRN-011).

### UC-11: Export a meeting to Word

- **Actors:** User
- **Description:** Export the memo, the transcript, or both to a .docx file for sharing.
- **Preconditions:** The meeting is Ended.
- **Postconditions:** The .docx file is saved in the location the user chose.
- **Traceability:** FR-EXP-001..007

**Main flow**
1. The user chooses Export and selects the content (memo / transcript / both).
2. The user chooses where to save (default name: meeting name + date).
3. The system creates the file containing the meeting information, the memo and/or the transcript (time, speaker, source text, translation; important sentences highlighted; manual notes).

**Exception flows**
- 1a. The meeting has not ended → do not allow export (FR-EXP-007).
- 1b. Memo selected but no memo exists → notify and let the user generate the memo first (FR-EXP-005).
- 3a. The file cannot be saved → report the error and allow choosing another location (FR-EXP-006).

### UC-12: Delete meetings

- **Actors:** User
- **Description:** Permanently delete one or more meetings.
- **Preconditions:** The meeting is not in the In progress/Paused state.
- **Postconditions:** The transcript, notes, memo and temporary audio (if any) are deleted from the computer.
- **Traceability:** FR-HIS-010, FR-HIS-012, NFR-SEC-005

**Main flow**
1. The user selects one or more meetings in History and chooses Delete.
2. The system asks for confirmation; the user confirms; the system deletes permanently.

**Exception flows**
- 1a. The meeting is In progress/Paused → do not allow deletion (FR-HIS-012).

### UC-13: Manage glossaries

- **Actors:** User
- **Description:** Create glossaries, add/edit/delete terms, and import/export Excel for sharing.
- **Preconditions:** None.
- **Postconditions:** The glossary is updated and usable for later meetings.
- **Traceability:** FR-GLO-001..005, FR-GLO-008..013

**Main flow**
1. The user creates a glossary (unique name).
2. The user adds a term: source term, language, and fixed translation into at least one other language.
3. The system saves it.

**Alternative flows**
- A1. Import Excel: download the template → fill it in → import; the system adds the valid rows and lists the invalid rows with reasons (FR-GLO-009..011).
- A2. Export the glossary to Excel in the template format to send to colleagues (FR-GLO-012).
- A3. Rename / delete a glossary (with confirmation); edit / delete terms (FR-GLO-002, 004).

**Exception flows**
- 2a. Duplicate term in the same glossary with the same language → report the duplicate, do not save (FR-GLO-005).
- A1a. The file does not match the template → import no rows and report an error.

### UC-14: Configure API key and Claude Code

- **Actors:** User, Third-party services
- **Description:** Enter the user's Soniox key; the system validates it and stores it securely; check that Claude Code is ready.
- **Preconditions:** The user has a funded Soniox account and has installed Claude Code.
- **Postconditions:** A valid key is stored encrypted and displayed masked; the Claude Code status is known.
- **Traceability:** FR-CFG-001..004, FR-CFG-007, NFR-SEC-002, NFR-SEC-004

**Main flow**
1. The user opens Settings, enters the key, and clicks Save.
2. The system validates the key with the service; if valid, it saves it and displays it masked, showing only the last 4 characters.
3. The system checks that Claude Code is installed and logged in, shows its status, and reminds the user to turn off the setting that allows data to be used to improve the model.

**Alternative flows**
- 1a. Replace or delete the key → apply from the next meeting (FR-CFG-004).

**Exception flows**
- 2a. Invalid key → do not save, report the reason (FR-CFG-002).
- 2b. No network → report "chưa kiểm tra được" (could not be checked yet).
- 3a. Claude Code not installed or not logged in → give install/login guidance; the app remains usable, only without context check and automatic memo (FR-CFG-007).

### UC-15: Install and update the app

- **Actors:** User
- **Description:** Install the app on Windows/macOS/Linux, receive and install updates, and uninstall.
- **Preconditions:** The computer meets NFR-COMP-001.
- **Postconditions:** The app is on the latest version and data is preserved.
- **Traceability:** FR-SYS-001..005, FR-SYS-008, FR-SYS-009

**Main flow**
1. The user runs the installer for their operating system; the app opens with a Vietnamese interface.
2. On startup with a network connection, the system checks for a new version and notifies the user.
3. The user chooses Update; the system installs the new version, keeping history, glossaries, key and settings.

**Alternative flows**
- 3a. A meeting is In progress/Paused → do not install the update (FR-SYS-004).
- A1. Uninstall → the system asks whether to delete or keep the data (FR-SYS-009).

**Exception flows**
- 3b. Update fails → keep the current version working and report the error (FR-SYS-005).
