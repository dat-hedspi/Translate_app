# Requirements Traceability Matrix (RTM)

> Sources: docs/srs.md v1.3, docs/use-cases.md, docs/architecture.md, docs/implementation-plan.md · Updated: 2026-12-07
> **Design ref**: ADRs and modules in architecture.md. **Plan ref**: chunk in implementation-plan.md. **Test ref**: `AT-Cxx` = acceptance test of the chunk, `NT-xx` = non-functional test (implementation-plan.md §5). When recording actual test results, append them to the Test ref column; do not overwrite.
> Requirement sources: `B<n>` = original brief; `USER-P<phase>-<n>` = user decision (SRS §1.2, §3.1, §3.3); `CON-xx` = constraint in SRS §2.5.

| Req ID | Requirement (summary) | Priority | Status | Source | Use case | Design ref | Plan ref | Test ref |
| :----- | :---------------- | :------ | :--------- | :---- | :------- | :--------- | :------- | :------- |
| FR-MEET-001 | When the user creates a new meeting → allow entering the meeting name, defaulting to the creation date and time | Must | Active | B7, USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-002 | When the user creates a new meeting → allow entering optional information: customer/company, part… | Must | Active | USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-003 | When the user creates a new meeting → require selecting one source language and one target language from {Vietnam… | Must | Active | B2, B3, USER-P2-2 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-004 | If the source language is the same as the target language → do not allow the meeting to start and ask the user to choose again | Must | Active | B3 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-005 | When the user creates a new meeting → require selecting the audio source: microphone, system audio, or both | Must | Active | USER-P1-2, USER-P2-5 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-006 | When the user opens the create-meeting screen → prefill the source language, target language, audio source and dev… | Should | Active | USER-P2-4 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-007 | When the user clicks Start → show a reminder to inform participants that the meeting will be rec… | Must | Active | USER-P2-4, USER-P1-6 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-008 | When the user confirms the reminder → start audio capture, recognition and translation, and move the meeting to the … state | Must | Active | B1 | UC-02 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-009 | When the user clicks Pause → stop audio capture, stop sending audio to third-party services and move the meeting … | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-010 | While the meeting is in the Paused state → clearly show the paused state on the meeting screen | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07, C08 | AT-C07, AT-C08 |
| FR-MEET-011 | When the user clicks Resume → resume audio capture, keep recording into the same meeting and return to the In pr… state | Must | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-012 | When the user clicks Reverse direction → swap the source and target languages for subsequent utterances, keep… | Must | Active | USER-P2-2, USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-013 | When the user changes the audio source or microphone device during the meeting → continue recording into the same meeting using … | Should | Active | USER-P2-4 | UC-04 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-014 | When the user clicks End → ask for confirmation, then stop audio capture, save the meeting to history and mo… | Must | Active | B7 | UC-07 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-MEET-015 | While the meeting is in the In progress or Paused state → continuously autosave the finalized source text and translations… | Must | Active | USER-P2-4 | UC-03, UC-08 | ADR-007; M-SESSION, UI | C04 | AT-C04 |
| FR-MEET-016 | If the app is closed unexpectedly before the meeting has ended then, the next time the app is opened → report that a meeting was inte… | Must | Active | USER-P2-4 | UC-08 | ADR-007; M-SESSION, UI | C15 | AT-C15 |
| FR-MEET-017 | While there is a meeting that has not ended → do not allow another meeting to start | Must | Active | USER-P2-18 | UC-02 | ADR-007; M-SESSION, UI | C06 | AT-C06 |
| FR-MEET-018 | When the user closes the app window while the meeting is in the In progress or Paused state → ask the us… | Must | Active | USER-P2-18 | UC-07 | ADR-007; M-SESSION, UI | C07 | AT-C07 |
| FR-AUD-001 | When the user selects an audio source that includes the microphone → list the microphone devices connected to the computer for the user to… | Must | Active | USER-P2-5 | UC-01, UC-02 | ADR-002; M-AUDIO | C01, C06 | AT-C01, AT-C06 |
| FR-AUD-002 | With the "âm thanh hệ thống" (system audio) audio source selected → capture the audio being played on the computer, including the audio of… | Must | Active | USER-P1-2 | UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-003 | With the "cả hai" (both) audio source selected → capture the microphone and system audio simultaneously in the same meeting | Must | Active | USER-P2-5 | UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-004 | While the meeting is in the In progress state → show the input volume level of each audio source being captured | Should | Active | USER-P2-5 | UC-03 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-AUD-005 | If there is no audio input for 30 consecutive seconds (parameter) while the meeting is in the In progress state → … | Should | Active | USER-P2-5 | UC-03 | ADR-002; M-AUDIO | C09 | AT-C09 |
| FR-AUD-006 | If the microphone device in use is disconnected → warn immediately, allow selecting another device and keep the s… | Must | Active | USER-P2-5 | UC-04 | ADR-002; M-AUDIO | C09 | AT-C09 |
| FR-AUD-007 | If the operating system has not granted permission to use the microphone or capture system audio → do not start the meeting, notify … | Must | Active | B4 | UC-01, UC-02 | ADR-002; M-AUDIO | C01 | AT-C01 |
| FR-TRN-001 | While the meeting is in the In progress state → convert captured speech into source text in real ti… | Must | Active | B1 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-002 | While the speaker has not finished the sentence → show the interim text of that sentence and update it as more speech… | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-003 | When a sentence has been fully recognized → finalize the sentence content and replace the interim text with the finalized content | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-004 | When finalizing a sentence → split speech into sentences and add punctuation appropriate to the sentence's language | Must | Active | USER-P2-7 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-005 | When a sentence in the source language is finalized → translate it into the target language and show the translation | Must | Active | B1, B3 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-006 | While a sentence in the source language is still in the Interim state → show an interim translation and replace it with the transla… | Should | Active | USER-P2-18 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-007 | When there are translated sentences that have not been checked → re-check the translations of those sentences in context (the sentences … | Must | Active | B6, USER-P2-7, USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-008 | When recognizing and translating → apply the entries of the glossaries selected for the meeting | Must | Active | B6, USER-P2-1 | UC-03 | ADR-004; M-MT | C03, C07 | AT-C03, AT-C07 |
| FR-TRN-009 | If a finalized sentence is not in the source language → show the source text, do not translate it, and record "Không dịch (khác… (Not translated (different…) | Must | Active | USER-P2-6 | UC-03 | ADR-004; M-MT | C02, C03, C07 | AT-C02, AT-C03, AT-C07 |
| FR-TRN-010 | When a sentence is finalized → save it to the meeting transcript: source text, language, translation, timestamp, spe… label | Must | Active | B7 | UC-03 | ADR-005; M-STORE | C04, C07 | AT-C04, AT-C07 |
| FR-TRN-011 | If translating a sentence fails → keep the source text, mark the sentence "Chưa dịch" (Not translated) and retranslate automatically when the service is back… | Must | Active | USER-P2-18 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-012 | If the Internet connection is lost or a third-party service does not respond during the meeting → show a connection-loss warning… | Must | Active | USER-P2-18 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-013 | If the recognition confidence of a sentence is below the threshold (parameter) → mark that sentence as "có thể chưa chí… (may not be accu…) | Should | Active | B6, USER-P2-18 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-TRN-014 | While the connection to third-party services is lost with the meeting in the In progress state → continue audio capture and … | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-015 | When the connection is restored → recognize and translate the temporarily held audio as catch-up, inserting the sentences at the correct posi… | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-016 | If the meeting ends while temporarily held audio remains unprocessed → process it as catch-up as soon as a connection is available, and only then gene… | Must | Active | USER-P2-19 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09, C12 | AT-C09, AT-C12 |
| FR-TRN-017 | If the connection loss lasts longer than 10 minutes (parameter) → warn the user, stop holding further audio and record … | Must | Active | USER-P3-4 | UC-06 | ADR-005, ADR-007; M-SESSION, M-BUFFER | C09 | AT-C09 |
| FR-TRN-018 | When showing a translation → show the sentence's check status: "Dịch máy (chưa kiểm tra)" (Machine translation (not checked)), "Đã ki… (Che…) | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-019 | While the meeting is in the In progress state → send unchecked sentences for checking in batches, every 20 seco… | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-020 | When a sentence's translation is replaced after checking → highlight that sentence for 5 seconds (parameter) and let … | Should | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-021 | If checking is not possible (Claude Code not installed/not logged in, plan quota exhausted, error) → keep the machine trans… | Must | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-TRN-022 | When the meeting ends → catch-up check every sentence still "chưa kiểm tra" (not checked) before generating the memo; translations the us… | Must | Active | USER-P4-5, USER-P4-6 | UC-07 | ADR-004; M-VERIFY, M-CCRUNNER | C19 | AT-C19 |
| FR-SPK-001 | When finalizing a sentence → automatically attach a speaker label of the form "Người nói N" (Speaker N); the same voice within one meeting … | Must | Active | USER-P2-1, USER-P2-8 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-SPK-002 | When the user renames a speaker label → apply the new name to every sentence carrying that label in the meeting,… | Must | Active | USER-P2-8 | UC-05, UC-10 | ADR-001; UI, M-STORE | C08, C13 | AT-C08, AT-C13 |
| FR-SPK-003 | When the user changes the speaker label of a specific sentence → change the label of that sentence only | Should | Active | USER-P2-18 | UC-05, UC-10 | ADR-001; UI, M-STORE | C08, C13 | AT-C08, AT-C13 |
| FR-SPK-004 | With the "cả hai" (both) audio source selected → record the audio source (Micro or Online) for each sentence | Should | Active | USER-P2-5 | UC-03 | ADR-003; M-STT | C07 | AT-C07 |
| FR-SPK-005 | If the speaker of a sentence cannot be determined → attach the label "Không xác định" (Unknown) | Should | Active | USER-P2-18 | UC-03 | ADR-003; M-STT | C02, C07 | AT-C02, AT-C07 |
| FR-DSP-001 | While the meeting is in the In progress or Paused state → show two panes: the source-text pane and the … pane | Must | Active | B5 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-002 | When showing a sentence → place the translation level with the corresponding source sentence | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-003 | When showing a sentence → show it with its timestamp and speaker label | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-004 | When there is a new sentence → auto-scroll both panes to the newest sentence | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-005 | When the user scrolls up to view older sentences → stop auto-scrolling and show the "Về câu mới nhất" (Jump to latest) button | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-006 | When the user clicks "Về câu mới nhất" → scroll to the newest sentence and re-enable auto-scroll | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-007 | When the user scrolls one pane → scroll the other pane to the same sentence position | Must | Active | USER-P2-9 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-008 | When the user changes the font size → apply it immediately to both panes and keep that font size for later use | Should | Active | USER-P2-9 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-009 | When the user selects a left-right or top-bottom layout → arrange the two panes in the selected layout and keep… | Should | Active | USER-P2-9 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-010 | When the user marks or unmarks a sentence as important → save the marked state and show… | Must | Active | USER-P2-10 | UC-05, UC-10 | ADR-001; UI | C08, C13 | AT-C08, AT-C13 |
| FR-DSP-011 | When the user turns on mini-window mode → show a compact window that always stays on top of other windows, sh… | Must | Active | USER-P2-10 | UC-05 | ADR-001; UI | C11 | AT-C11 |
| FR-DSP-012 | When the user turns off mini-window mode → return to the full two-pane screen without interrupting the meeting | Must | Active | USER-P2-10 | UC-05 | ADR-001; UI | C11 | AT-C11 |
| FR-DSP-013 | When the user enters a manual note during the meeting → save the note with a timestamp to the meeting | Should | Active | USER-P2-10 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-014 | When the user selects text in the source-text pane or the translation pane and chooses Copy → put that text… | Could | Active | USER-P2-10 | UC-05 | ADR-001; UI | C08 | AT-C08 |
| FR-DSP-015 | While the meeting has started but there are no sentences yet → show the "Đang nghe…" (Listening…) state in both pan… | Should | Active | USER-P2-18 | UC-03 | ADR-001; UI | C08 | AT-C08 |
| FR-GLO-001 | When the user creates a glossary → require entering the glossary name | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-002 | When the user renames or deletes a glossary → perform that action; for deletion → ask for confir… | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-003 | When the user adds a term to a glossary → allow entering the source term, the language of the source term and the… | Must | Active | B6, USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-004 | When the user edits or deletes a term → save the change to the glossary | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-005 | If the source term already exists in the same glossary with the same language → report the duplicate and do not save | Must | Active | USER-P2-18 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-006 | When the user creates a meeting → allow selecting zero, one or more glossaries to apply to the meeting | Must | Active | USER-P2-11 | UC-02 | ADR-005; M-GLO | C06 | AT-C06 |
| FR-GLO-007 | If the selected glossaries contain the same source term with different translations → warn on selection and … | Should | Active | USER-P2-18 | UC-02 | ADR-005; M-GLO | C06 | AT-C06 |
| FR-GLO-008 | When the user edits a glossary during the meeting → apply the change to sentences recognized after the point… | Should | Active | USER-P2-18 | UC-04, UC-13 | ADR-005; M-GLO | C07, C10 | AT-C07, AT-C10 |
| FR-GLO-009 | When the user chooses Download template → provide an Excel template file for importing glossaries | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-010 | When the user imports an Excel file in the correct template into a glossary → add the valid rows to that glossary | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-011 | If the imported file contains invalid rows (missing source term, missing translation, duplicate) → skip those ro… | Must | Active | USER-P2-18 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-012 | When the user exports a glossary → create an Excel file in exactly the import template | Must | Active | USER-P2-11 | UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-GLO-013 | When the user highlights a passage in the transcript and chooses "Thêm vào từ điển" (Add to glossary) → open the add-term form wi… | Could | Active | USER-P2-11 | UC-10, UC-13 | ADR-005; M-GLO | C10 | AT-C10 |
| FR-HIS-001 | When the user opens History → show the list of meetings saved on the computer, newest first, each row incl… | Must | Active | B7, USER-P2-12 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-002 | When the user searches → filter the list by meeting name, customer, date range and keyword in… | Must | Active | USER-P2-12 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-003 | If no meeting matches the search criteria → show the message "Không tìm thấy cuộc họp phù hợp" (No matching meeting found) | Should | Active | USER-P2-18 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-004 | When the user opens a meeting in history → show the meeting information, the two-pane transcript per F… | Must | Active | B7 | UC-09 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-005 | When the user edits the source text of a sentence in the source language → save the new content and let the user … | Must | Active | USER-P2-7 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-006 | When the user edits the translation of a sentence → save the new translation | Must | Active | USER-P2-7 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-007 | When a sentence is edited manually → mark that sentence as "đã sửa" (edited) | Should | Active | USER-P2-18 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-008 | When the user edits the meeting information (name, customer, participants, topic) → save the new information | Must | Active | USER-P2-4 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-009 | When the user opens an ended meeting → allow renaming speakers and marking important sentences as du… | Should | Active | USER-P2-8, USER-P2-10 | UC-10 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-010 | When the user chooses to delete one or more meetings → ask for confirmation, then permanently delete the transcript, no… | Must | Active | USER-P2-12 | UC-12 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-HIS-011 | While a meeting is in the Interrupted state → show that state in the list and allow the user … | Must | Active | USER-P2-4 | UC-08 | ADR-005; M-STORE, UI | C13, C15 | AT-C13, AT-C15 |
| FR-HIS-012 | While a meeting is in the In progress or Paused state → do not allow deleting that meeting | Must | Active | USER-P2-18 | UC-12 | ADR-005; M-STORE, UI | C13 | AT-C13 |
| FR-MEMO-001 | When the meeting moves to the Ended state → automatically generate a memo in Vietnamese, regardless of the source language… | Must | Active | B7, USER-P2-13, USER-P2-14 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-002 | When generating the memo → put at the top of the memo: meeting name, date and time, duration, customer, participants, to… | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-003 | When generating the memo → create all 4 sections: Summary of main content, Decisions / points of agreement, Action items, Is… | Must | Active | USER-P2-13 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-004 | When creating the Action items section → record for each item: owner, content, due date; any information the meeting… | Must | Active | USER-P2-13 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-005 | If the meeting has no content for a section of the memo → write "Không có" (None) in that section | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-006 | When generating the memo → prioritize including the content of sentences marked important and the user's manual notes… | Must | Active | USER-P2-10 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-007 | When generating the memo → attach to each point in the memo the timestamp of the source sentence in the transcript, and when the user… | Should | Active | B6, USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-008 | When generating the memo → use the manually edited content of the transcript (if any) | Must | Active | USER-P2-7 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-009 | When the user edits the memo → save the edited content | Must | Active | USER-P2-18 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-010 | When the user chooses Regenerate memo → warn that the current memo (including manually edited parts) will be repla… | Must | Active | USER-P2-18 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-011 | If memo generation fails → report the error, keep the old memo (if any) and let the user try again | Must | Active | USER-P2-18 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-012 | When the user chooses Generate memo for an Ended meeting that has no memo → generate the memo per FR-MEMO-001..… | Must | Active | USER-P2-14 | UC-10 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-MEMO-013 | If the memo cannot be generated with Claude Code → let the user copy the prompt together with the transcript to generate the memo in … | Must | Active | USER-P4-5 | UC-07 | ADR-004; M-MEMO, M-CCRUNNER | C12 | AT-C12 |
| FR-EXP-001 | When the user chooses Export for an Ended meeting → allow choosing the export content: memo, transcript, or … | Must | Active | USER-P1-5, USER-P2-15 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-002 | When the user confirms the export → create a Word file (.docx) and let the user choose where to save it | Must | Active | USER-P2-15 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-003 | When creating the export file → put the meeting information at the top of the file: name, date and time, duration, customer, parti… | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-004 | When exporting the transcript → write each sentence with: timestamp, speaker, source text, translation; sentences marked impo… | Must | Active | USER-P2-9, USER-P2-10 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-005 | If the user chooses to export the memo for a meeting that has no memo → notify and let the user generate the memo first | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-006 | If the file cannot be saved (no write permission, disk full) → report the error and allow choosing another location | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-EXP-007 | While the meeting is in the In progress, Paused or Interrupted state → do not allow exporting that meeting | Must | Active | USER-P2-18 | UC-11 | ADR-001; M-EXPORT | C14 | AT-C14 |
| FR-CFG-001 | When the user enters the API key of the speech recognition and translation service (Soniox) in Settings and clicks Sa… | Must | Active | B8, USER-P2-16, USER-P4-4, USER-P4-7 | UC-14 | ADR-003, ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-002 | If the key is invalid → do not save the key and show the reason returned by the service | Must | Active | USER-P2-16 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-003 | When showing a saved key → mask the key, showing only the last 4 characters | Must | Active | USER-P2-18 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-004 | When the user replaces or deletes the key → apply it from the next meeting | Must | Active | USER-P2-16 | UC-14 | ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-005 | While there is no valid key for the speech recognition and translation service → do not allow the meeting to start and… | Must | Active | USER-P2-16, USER-P4-1 | UC-01, UC-02 | ADR-003, ADR-005, ADR-007; M-SETTINGS | C05 | AT-C05 |
| FR-CFG-006 | If the service rejects the key (expired, revoked) or reports that the quota is exhausted during the meeting → clearly report which service… | Must | Active | USER-P2-18, USER-P4-1 | UC-06 | ADR-005, ADR-007; M-SETTINGS | C09 | AT-C09 |
| FR-CFG-007 | When the user opens Settings or Device check → check that Claude Code is installed and logged in on… | Must | Active | USER-P4-5, USER-P4-6 | UC-01, UC-14 | ADR-004; M-CCRUNNER, M-SETTINGS | C05, C19 | AT-C05, AT-C19 |
| FR-SYS-001 | provide installers for Windows, macOS and Linux | Must | Active | B4, CON-01 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-002 | When the app starts and an Internet connection is available → check for a new version and notify the user if there is one | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-003 | When the user chooses Update → install the new version and keep the meeting history, glossaries, API key and… | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-004 | While the meeting is in the In progress or Paused state → do not install the update | Must | Active | USER-P2-17 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-005 | If the update fails → keep the current version working normally and report the error | Must | Active | USER-P2-18 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| FR-SYS-006 | When the user chooses Device check → allow a test capture from the selected audio source, showing the audio level and the recogni… text | Must | Active | USER-P2-17 | UC-01 | ADR-002, ADR-003; UI | C15 | AT-C15 |
| FR-SYS-007 | When the user chooses Device check → check the Internet connection and API key, and report the result of each it… | Must | Active | USER-P2-17 | UC-01 | ADR-002, ADR-003; UI | C15 | AT-C15 |
| FR-SYS-008 | show the interface (menus, buttons, messages) in Vietnamese | Must | Active | USER-P2-17 | UC-15 | ADR-001; UI i18n | C00 | AT-C00 |
| FR-SYS-009 | When the user uninstalls the app → ask the user whether to delete the data (history, glossaries, API key) or kee… | Should | Active | USER-P2-18 | UC-15 | ADR-006; M-UPDATE | C16 | AT-C16 |
| NFR-ACC-001 | ≥ 90% of sentences of the checked translation are rated "accurate in meaning" by a person fluent in both languages, measured on a … set | Must | Active | B6, USER-P3-1, USER-P4-6; sample set: TBD-02 | — | ADR-003, ADR-004 | C17, C19 | NT-01 |
| NFR-ACC-002 | For noisy meeting rooms or many overlapping speakers, the rate of sentences translated accurately in meaning is measured and reported using the same… | Should | Active | USER-P3-1 | — | ADR-003, ADR-004 | C17 | NT-01 |
| NFR-ACC-003 | ≥ 85% of sentences are attributed to the correct speaker, meetings of ≤ 4 people, clear audio. (Proposed value applied provisionally, no… | Must | Active | USER-P2-8; TBD-04 | — | ADR-003, ADR-004 | C02 | NT-02 |
| NFR-ACC-004 | Clear audio: Japanese CER ≤ 10%, English WER ≤ 10%, Vietnamese WER ≤ 15%. (Proposed, applied provisionally, … | Must | Active | B6; TBD-04 | — | ADR-003, ADR-004 | C02 | NT-02 |
| NFR-ACC-005 | 100% of terms in the selected glossaries, when recognized correctly, are translated exactly according to the fixed transla… | Must | Active | B6, USER-P2-11 | — | ADR-003, ADR-004 | C10 | NT-04 |
| NFR-PERF-001 | The first interim text appears within ≤ 1.5 seconds of the speaker starting to speak, on a stable network. (Propo… | Should | Active | USER-P2-7; TBD-10 | — | ADR-003, ADR-004 | C02 | NT-03 |
| NFR-PERF-002 | The translation of a finalized sentence appears within ≤ 3 seconds of the speaker finishing the sentence for ≥ 90% of sentences, and ≤ … | Must | Active | B1, USER-P3-2; TBD-03 | — | ADR-003, ADR-004 | C03, C07 | NT-03 |
| NFR-PERF-003 | The memo is generated within ≤ 60 seconds for a 1-hour meeting and ≤ 3 minutes for a 4-hour meeting; content appears progressively… | Should | Active | TBD-08 | — | ADR-003, ADR-004 | C12 | NT-10 |
| NFR-PERF-004 | Minimum machine: 4-core CPU, 8 GB RAM; during a meeting the app uses ≤ 15% average CPU and ≤ 600 MB RAM, no… | Must | Active | USER-P1-2; TBD-09 | — | ADR-003, ADR-004 | C17 | NT-05 |
| NFR-PERF-005 | While Claude Code is available, ≥ 90% of sentences have the status "Đã kiểm tra" (Checked) or "Đã sửa theo ngữ cảnh" (Corrected in context) wi… | Should | Active | USER-P4-6 | UC-03 | ADR-004; M-VERIFY | C17, C19 | NT-11 |
| NFR-CAP-001 | A continuous 4-hour meeting still meets NFR-PERF-002 and does not cause the app to hang or exit | Must | Active | USER-P3-3 | — | ADR-005, ADR-007 | C17 | NT-05 |
| NFR-REL-001 | When the app or computer shuts down unexpectedly, finalized content lost is no more than the last 10 seconds | Must | Active | USER-P3-7 | UC-08 | ADR-005; M-BUFFER | C04 | NT-06 |
| NFR-REL-002 | When the connection is lost, the app temporarily holds up to 10 minutes of audio for catch-up translation (FR-TRN-014..017) | Must | Active | USER-P3-4 | UC-06 | ADR-005; M-BUFFER | C09 | NT-06 |
| NFR-SEC-001 | Meeting history, notes, memos and glossaries are stored on the computer in encrypted form, bound to the operating-system login acc… | Must | Active | USER-P3-5 | — | ADR-005 | C04 | NT-07 |
| NFR-SEC-002 | The API key is stored encrypted using the same mechanism as NFR-SEC-001, and is never written to logs or export files | Must | Active | USER-P2-16, USER-P2-18 | UC-14 | ADR-005 | C05 | NT-07 |
| NFR-SEC-003 | All data sent to third-party services and to the update distribution server is encrypted in transit. The specific stand… | Must | Active | USER-P1-6 | — | ADR-007 | C16 | NT-07 |
| NFR-SEC-004 | The recognition and translation service used for meetings has terms stating that content is not used for training. Confi… | Must | Active | CON-03, USER-P1-6, USER-P4-4; TBD-12 | UC-14 | ADR-003, ADR-004 | C02, C03, C05, C19 | NT-10 |
| NFR-SEC-005 | Temporarily held audio (FR-TRN-014) is deleted from the computer immediately after catch-up translation completes or when the meeting is deleted | Must | Active | USER-P2-1, USER-P2-19 | UC-06, UC-12 | ADR-005; M-BUFFER | C09 | NT-07 |
| NFR-COMP-001 | Runs on Windows 10, Windows 11, macOS 13 or later, Ubuntu 22.04 or later. Other Linux distributions are not … | Must | Active | B4, USER-P3-6 | — | ADR-001, ADR-002 | C01, C16, C17 | NT-08 |
| NFR-COMP-002 | Captures audio from Zoom, Microsoft Teams, Google Meet (desktop and browser versions) … | Must | Active | USER-P1-2 | — | ADR-001, ADR-002 | C01, C17 | NT-08 |
| NFR-L10N-001 | Displays and exports correctly Vietnamese with diacritics, Japanese characters (Kanji, Hiragana, Katakana) and English, wit… | Must | Active | B2 | — | ADR-001 | C14 | NT-09 |
| NFR-USE-001 | Vietnamese interface (FR-SYS-008). Learnability target: not yet defined, to be proposed in Basic Design | Should | Active | USER-P2-17 | — | ADR-001 | C17 | NT-10 |
| NFR-OBS-001 | Write error logs on the computer for IT support, containing no meeting content or API keys. Details: Basic Design | Should | Active | NFR-SEC-002 | — | ADR-007 | C17 | NT-07 |

## Statistics

- FR: 128 · NFR: 23 · Use case: 15 · Chunk: C00–C19
- Requirements not mapped to a chunk: none
- Every FR has at least one use case, one ADR and one chunk; every NFR has at least one NT.
