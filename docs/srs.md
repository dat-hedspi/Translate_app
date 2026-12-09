# Software Requirements Specification (SRS): Real-time Meeting Translation Application

> Version: 1.4 · Status: Finalized (amended) · Updated: 2026-12-09
> Requirement syntax: EARS (English rendering of EARS-VI)

## Revision history
| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-12-07 | BA (Claude) with the user | First specification, derived from brief B1–B8 and the requirements interview: 121 FR / 11 areas, 22 NFR, 15 use cases, 11 TBD. |
| 1.1 | 2026-12-07 | BA (Claude) with the user | Context changed to a personal project, coded by AI (USER-P4-1..4). Amended FR-CFG-001, 005, 006 (the user's own API keys, 2 services); DEP-01. Filled in proposed values, applied provisionally, for NFR-ACC-003/004, NFR-PERF-001..004 and TBD-01..11; added TBD-12, TBD-13. No IDs deleted. |
| 1.2 | 2026-12-07 | BA (Claude) with the user | Changed the translation and memo approach to reduce cost (USER-P4-5, USER-P4-6): real-time translation via Azure Translator; Claude Code running in the background (the user's Claude plan) performs the context check of translations and generates memos. Amended FR-TRN-007, FR-CFG-001, FR-CFG-005, NFR-ACC-001, NFR-SEC-004, DEP-01, USER-P4-4. Added FR-TRN-018..022, FR-MEMO-013, FR-CFG-007, NFR-PERF-005. |
| 1.3 | 2026-12-07 | BA (Claude) with the user | Changed provider after the research in C02 (USER-P4-7): **Soniox** performs speech recognition and translation in a single stream, replacing Azure AI Speech + Azure AI Translator. Reason: the Azure Speech free F0 tier allows only 1 concurrent session (so the "Cả hai" (Both) mode cannot run) and has no real-time speaker diarization. Amended USER-P4-4, USER-P4-6, DEP-01, FR-CFG-001, FR-CFG-005, IF-SW-01, IF-SW-02, NFR-SEC-004, TBD-05. Added USER-P4-7. |
| 1.4 | 2026-12-09 | BA (Claude) with the user | Acceptance testing (C18): amended FR-AUD-001 ("Monitor of …" loopback sources are not listed as microphones). |

## 1. Introduction
### 1.1 Purpose of this document
This document fully specifies the requirements of the real-time translation application used in meetings. It is the authoritative source for the subsequent steps: architecture design, screen list, estimate, testing. Readers: product owner, BA, PM, architect, developers, QA.

Every requirement has a **Source** column: `B<n>` is an item in the original brief (section 1.5), `USER-P1-<n>` is a decision made by the user in the requirements interview on 2026-12-07.

### 1.2 Product vision and scope
**Problem.** In meetings with customers who speak Japanese or English, staff depend entirely on the interpreter: it is hard to check whether the translation is correct, there is no transcript to review afterwards, and they have to note down the key information themselves.

**Vision.** A desktop application installed on the staff member's computer that listens to the meeting (in person or online), displays the original speech and its translation in real time in two side-by-side panes, saves the entire meeting, and generates a memo summarizing the key information after the meeting.

**Scope decisions (Phase 1):**

| ID | Decision | Source |
|---|---|---|
| USER-P1-1 | An **internal company tool**. Not sold externally, no charging, no multi-organization management. | User, 2026-12-07 |
| USER-P1-2 | Used for both **in-person meetings** (listening via the microphone) and **online meetings** (Zoom/Teams/Meet running on the same computer). | User, 2026-12-07 |
| USER-P1-3 | Usable **both with and without an interpreter**, depending on the meeting. | User, 2026-12-07 |
| USER-P1-4 | The two-pane screen is shown **only on the user's computer**. Not projected for the whole room, not shared to other devices. | User, 2026-12-07 |
| USER-P1-5 | History and memos are stored **on the user's computer**; sharing is done by **exporting files**. No central server, no login. | User, 2026-12-07 |
| USER-P1-6 | Audio/content may be sent to third-party cloud services, **only to services that commit not to retain the data and not to use it for training**. | User, 2026-12-07 |
| USER-P1-7 | **The MVP includes all 8 items B1–B8**, running on Windows, macOS and Linux. | User, 2026-12-07 |
| USER-P4-1 | **Amendment v1.1:** this is a **personal project**, used in the user's work meetings. Replaces the "internal company tool" part of USER-P1-1; the rest of USER-P1-1 remains unchanged. No IT department issues API keys: the user has their own service accounts. | User, 2026-12-07 |
| USER-P4-2 | All code is written by AI (vibe coding), following the chunks in `docs/implementation-plan.md`; the priority is to deliver a usable version as early as possible. | User, 2026-12-07 |
| USER-P4-3 | The user delegates to the BA/architect the proposal of technologies and of values for the TBDs; proposed values are applied provisionally for implementation and finalized after the PoC (C02, C03). | User, 2026-12-07 |
| USER-P4-4 | Providers (amended v1.3, pending measurement NT-02): **Soniox** (real-time API) for speech recognition and real-time translation in a single stream; Azure AI Translator is the fallback for translation; **Claude Code running in the background** (signed in with the user's Claude plan) for the context check of translations and for memos. The Claude API is not used. See docs/architecture.md ADR-003, ADR-004. | User, 2026-12-07 |
| USER-P4-5 | Memos are generated by **Claude Code running in the background** (the user's plan), automatically when the meeting ends; without Claude Code, the user copies the prompt to generate the memo in another Claude application. Personal use only. | User, 2026-12-07 |
| USER-P4-6 | Real-time translation via **Soniox** directly within the recognition stream (amended v1.3; previously: Azure Translator); immediately afterwards, **Claude Code running in the background checks and corrects translations by context** during the meeting. The BA proposes checking in batches (every 20 seconds or 8 sentences) because calling it per sentence is not feasible in terms of speed and plan quota. | User + BA proposal, 2026-12-07 |
| USER-P4-7 | Chose **Soniox for both recognition and translation** (replacing Azure). Accepts usage-based cost: ~$0.12/hour of audio for recognition (including speaker diarization and language identification), with translation charged additionally per token (BA estimate ~$0.06/hour, unconfirmed); prepaid, no monthly fee. Translation can be switched on/off via configuration so that it can be moved to Azure Translator. | User, 2026-12-07 |

**In scope:** capturing audio from the microphone and system audio; real-time speech recognition and translation between Vietnamese, English and Japanese; two-pane display; meeting session management; history; memos; file export; configuration of third-party services; installation on 3 operating systems.

**Out of scope (this version):** central server, login, access control; sharing the translation screen with other participants; projecting for the whole room; direct integration as a bot in Zoom/Teams/Meet; mobile/web apps; charging; languages other than Vietnamese, English and Japanese.

### 1.3 Goals and success metrics
| ID | Goal | Metric |
|---|---|---|
| G-1 | The user understands what the customer says almost immediately | Translation display latency: see NFR-PERF |
| G-2 | Translations are accurate enough for the user to trust them and compare them against the interpreter (B6) | Accuracy: see NFR-ACC |
| G-3 | No information is lost after the meeting | 100% of ended meetings have a complete transcript and a reviewable memo |
| G-4 | Reduce the time spent writing meeting minutes | No current-state data yet → TBD-01 |

### 1.4 Glossary
See Appendix A.
### 1.5 Reference documents
| ID | Document | Date | Notes |
|---|---|---|---|
| B | User's requirements brief (items B1–B8) | 2026-12-07 | Origin of the requirements |

**Original brief (quoted verbatim; English translation):**
- B1: Display the translated language in real time when the customer and the interpreter talk
- B2: Expected languages: English, Vietnamese and Japanese
- B3: Ability to select the source language and the target language
- B4: Build an app that can be installed on Windows, Linux and Mac
- B5: Display in a two-pane screen: what the customer says, and what it is translated into
- B6: Ensure high accuracy
- B7: Store the meeting history and have a memo (summary) feature for the key information
- B8: Third-party APIs can be used to ensure translation accuracy

## 2. Overall description
### 2.1 Context and system boundary
The application runs standalone on the user's computer. Outside the boundary are: the speakers in the meeting (customer, interpreter, staff), online meeting applications (audio source), third-party cloud services (speech recognition, translation, summarization), and the destination of exported files.

```mermaid
graph LR
    kh(["Customer (speaker)"])
    pdv(["Interpreter (speaker)"])
    nv(["User (staff member)"])
    mtg["Online meeting application"]
    subgraph app["Meeting translation app (on the user's computer)"]
        core["Audio capture · Recognition · Translation · Display · History · Memo"]
    end
    cloud["Third-party cloud services (STT / translation / summarization)"]
    file["Exported files (sharing)"]
    kh -- "speech via microphone" --> core
    pdv -- "speech via microphone" --> core
    mtg -- "system audio" --> core
    nv -- "operates, views the screen" --> core
    core <-- "audio / text ↔ results" --> cloud
    core --> file
```

### 2.2 Functional overview
| Area | Code | Main content | FR count |
|---|---|---|---|
| Meeting session | MEET | Create, start, pause, reverse translation direction, end, recover | 18 |
| Audio capture | AUD | Microphone, system audio, both; audio level; warnings | 7 |
| Recognition & translation | TRN | Interim text, sentence finalization, real-time translation, context check, glossary, network loss | 22 |
| Speaker diarization | SPK | Automatic labels, renaming | 5 |
| Two-pane display | DSP | Two aligned panes, auto-scroll, marking, notes, mini window | 15 |
| Glossary | GLO | Multiple glossaries, add/edit/delete, Excel import/export | 13 |
| History | HIS | List, search, view, edit, delete | 12 |
| Memo | MEMO | Auto-generated at the end, 4 parts, Vietnamese, edit, regenerate, copy prompt as fallback | 13 |
| File export | EXP | Word (.docx): memo / transcript | 7 |
| Service configuration | CFG | Soniox API key, Claude Code status | 7 |
| Installation & general settings | SYS | Installers for 3 OSs, updates, device check | 9 |

### 2.3 User classes and characteristics
| ID | Class | Description | Source |
|---|---|---|---|
| ROLE-01 | User (staff member) | A company employee who installs the app, controls meeting sessions, reads translations, views history, generates and exports memos. May not know the customer's language. | B1, USER-P1-1, USER-P1-4 |
| ROLE-02 | Interpreter | May be the person who installs and uses the app to follow and cross-check their own interpretation. Within the app, the interpreter uses the same functions as ROLE-01. | B1, USER-P1-3 |
| EXT-01 | Customer | A speaker in the meeting; does not operate the app and does not see the screen. | B1, USER-P1-4 |

Because the app runs on a personal computer and has no login, the app has **no access control**: anyone who can open the app on the computer can use all functions.

### 2.4 Operating environment
- A personal computer running Windows, macOS or Linux (specific versions: NFR-COMP). (B4)
- Meeting rooms with background noise and multiple speakers; or online meetings via Zoom/Teams/Meet on the same computer. (USER-P1-2)
- An Internet connection is required to use third-party services. (B8, USER-P1-6)
- Meeting languages: Vietnamese, English, Japanese. (B2)

### 2.5 Constraints
| ID | Constraint | Source |
|---|---|---|
| CON-01 | A desktop application installable on Windows, macOS, Linux. | B4 |
| CON-02 | Only the three languages Vietnamese, English, Japanese are supported in this version. | B2 |
| CON-03 | Only third-party services that commit not to retain customer data and not to use it for training are used. | USER-P1-6 |
| CON-04 | No central server; data resides on the user's computer. | USER-P1-5 |

### 2.6 Assumptions and dependencies
| ID | Assumption / dependency | Accepted by | Source |
|---|---|---|---|
| DEP-01 | **Dependency:** the user has a prepaid Soniox account (pay-as-you-go, see USER-P4-7; amended v1.3) and Claude Code installed and signed in with the user's Claude plan. The context check and memos consume the plan's quota. | User, 2026-12-07 | B8, USER-P4-4..7 |
| DEP-02 | **Dependency:** an Internet connection is available during the meeting; if the network is lost, catch-up translation is only possible for 10 minutes (NFR-REL-002). | User, 2026-12-07 | USER-P3-4 |

## 3. Specific requirements
### 3.1 Functional requirements

Conventions: priority follows MoSCoW (Must/Should/Could). Every item in brief B1–B8 and every item the user selected for the MVP (USER-P1-7) is **Must** unless stated otherwise. `USER-P2-<n>` is a decision made by the user in Phase 2 (2026-12-07). Requirements with source `USER-P2-18` were proposed by the BA and approved by the user as a single batch on 2026-12-07. Values marked "(parameter)" are configurable parameters; the stated value is the default. All FRs belong to the MVP (USER-P1-7); the Should/Could levels are BA suggestions for prioritization when the schedule is squeezed and **have not been confirmed by the user** (TBD-11).

**User decisions in Phase 2:**

| ID | Decision |
|---|---|
| USER-P2-1 | Add the **Glossary** and **Speaker diarization** areas to the MVP. Do not store the original audio recording, do not read translations aloud (TTS). |
| USER-P2-2 | **Fixed one-way** translation: select one source language and one target language. |
| USER-P2-3 | When there is no interpreter, staff themselves speak a common language; the app only helps staff understand the customer and saves the content. |
| USER-P2-4 | Meeting session: has a name, customer/participant/topic information, remembers the previous settings, reminds the user to announce the recording; during the meeting: pause/resume, reverse translation direction, change audio source, autosave and recovery. |
| USER-P2-5 | Audio capture: select the microphone, capture microphone + computer audio simultaneously, show the audio level, warn about silence / device loss. |
| USER-P2-6 | Utterances not in the source language: show the source text, do not translate. |
| USER-P2-7 | Recognition & translation: show interim text while speaking, automatic sentence segmentation and punctuation, translate using the context of preceding sentences, edit source text / translation after the meeting. |
| USER-P2-8 | Speaker diarization: automatic "Người nói N" (Speaker N), the user can rename it. |
| USER-P2-9 | Display: source sentence and translated sentence aligned side by side, auto-scroll that stops while reviewing, adjustable font size and layout, show the time and speaker of each sentence. |
| USER-P2-10 | In-meeting actions: mark important sentences, always-on-top mini window, manual notes, copy text. |
| USER-P2-11 | Glossary: add/edit/delete terms, multiple glossaries, Excel import/export, quick add from the transcript. |
| USER-P2-12 | History: list + search, delete meetings. **No** automatic deletion of old meetings, **no** re-translation of a whole meeting into another language. |
| USER-P2-13 | The memo has 4 parts: summary, decisions/agreed points, action items, open issues. The memo is **always written in Vietnamese**. |
| USER-P2-14 | The memo is **generated automatically when the meeting ends**; it can be edited and regenerated. No interim memo during the meeting. |
| USER-P2-15 | File export only in **Word (.docx)** format; the user chooses to export the memo, the transcript, or both. |
| USER-P2-16 | Third-party services: **a single provider chosen by the project**; IT issues the company API key, the user enters it once in "Cài đặt" (Settings); the app validates the API key. |
| USER-P2-17 | General settings: automatic update check, device check before meetings. **UI in Vietnamese only.** No usage-time statistics. |
| USER-P2-18 | Approved the entire "BA proposals" batch (34 items: error handling, default values, parameters). |
| USER-P2-19 | When the network is lost mid-meeting: buffer the audio temporarily on the computer, perform catch-up recognition and translation when the network returns, then delete the temporary audio. |
| USER-P2-20 | The list of 11 functional areas is complete; no areas are added. |

#### 3.1.1 Meeting session (MEET)

Meeting lifecycle: `Đang họp` (In progress) ⇄ `Tạm dừng` (Paused) → `Đã kết thúc` (Ended); `Đang họp`/`Tạm dừng` → `Gián đoạn` (Interrupted) (app closed unexpectedly) → `Đang họp` (resumed) or `Đã kết thúc`.

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-MEET-001 | When the user creates a new meeting, the system shall allow entry of the meeting name, defaulting to the creation date and time. | Must | Active | B7, USER-P2-4 | The name must not be empty. |
| FR-MEET-002 | When the user creates a new meeting, the system shall allow entry of optional information: customer/company, participants, topic. | Must | Active | USER-P2-4 | Used for search (FR-HIS) and the memo (FR-MEMO). |
| FR-MEET-003 | When the user creates a new meeting, the system shall require the selection of one source language and one target language from {Vietnamese, English, Japanese}. | Must | Active | B2, B3, USER-P2-2 | |
| FR-MEET-004 | If the source language is the same as the target language, then the system shall not allow the meeting to start and shall ask the user to select again. | Must | Active | B3 | |
| FR-MEET-005 | When the user creates a new meeting, the system shall require the selection of the audio source: microphone, system audio, or both. | Must | Active | USER-P1-2, USER-P2-5 | |
| FR-MEET-006 | When the user opens the create-meeting screen, the system shall prefill the source language, target language, audio source and microphone device used in the most recent meeting. | Should | Active | USER-P2-4 | First use: default source Japanese → target Vietnamese. |
| FR-MEET-007 | When the user clicks "Bắt đầu" (Start), the system shall display a reminder to inform the participants that the meeting will be recorded and sent to a third-party translation service, and shall start listening only after the user confirms. | Must | Active | USER-P2-4, USER-P1-6 | |
| FR-MEET-008 | When the user confirms the reminder, the system shall start audio capture, recognition and translation, and shall move the meeting to the "Đang họp" state. | Must | Active | B1 | |
| FR-MEET-009 | When the user clicks "Tạm dừng" (Pause), the system shall stop audio capture, stop sending audio to the third-party service and move the meeting to the "Tạm dừng" state. | Must | Active | USER-P2-4 | The paused period is not recorded. |
| FR-MEET-010 | While the meeting is in the "Tạm dừng" state, the system shall clearly display the paused status on the meeting screen. | Must | Active | USER-P2-4 | Prevents the user from thinking the app is still listening. |
| FR-MEET-011 | When the user clicks "Tiếp tục" (Resume), the system shall resume audio capture, continue recording into the same meeting and return it to the "Đang họp" state. | Must | Active | USER-P2-4 | |
| FR-MEET-012 | When the user clicks "Đảo chiều dịch" (Reverse direction), the system shall swap the source and target languages for subsequent utterances, keeping the sentences already displayed unchanged. | Must | Active | USER-P2-2, USER-P2-4 | The time of the reversal is recorded in the meeting transcript. |
| FR-MEET-013 | When the user changes the audio source or microphone device during the meeting, the system shall continue recording into the same meeting using the new audio source without ending the meeting. | Should | Active | USER-P2-4 | |
| FR-MEET-014 | When the user clicks "Kết thúc" (End), the system shall request confirmation, then stop audio capture, save the meeting to history and move it to the "Đã kết thúc" state. | Must | Active | B7 | |
| FR-MEET-015 | While the meeting is in the "Đang họp" or "Tạm dừng" state, the system shall continuously autosave the source text and translations produced so far to the computer. | Must | Active | USER-P2-4 | Maximum amount of data that may be lost: NFR-REL-001. |
| FR-MEET-016 | If the app is closed unexpectedly before the meeting has ended, then, on the next app launch, the system shall report that a meeting was interrupted and let the user choose "Tiếp tục cuộc họp" (Resume meeting) or "Kết thúc và lưu" (End and save). | Must | Active | USER-P2-4 | |
| FR-MEET-017 | While an unfinished meeting exists, the system shall not allow another meeting to start. | Must | Active | USER-P2-18 | One computer, one meeting at a time. |
| FR-MEET-018 | When the user closes the app window while the meeting is in the "Đang họp" or "Tạm dừng" state, the system shall ask the user to choose between "Kết thúc cuộc họp" (End meeting) and cancelling the close action. | Must | Active | USER-P2-18 | |

#### 3.1.2 Audio capture (AUD)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-AUD-001 | When the user selects an audio source that includes the microphone, the system shall list the microphone devices connected to the computer for the user to select. | Must | Active | USER-P2-5 | Loopback sources named "Monitor of …" (Linux) are not microphones and are not listed (v1.4). |
| FR-AUD-002 | Where the "âm thanh hệ thống" (System audio) audio source is selected, the system shall capture the audio being played on the computer, including the audio of online meeting applications. | Must | Active | USER-P1-2 | |
| FR-AUD-003 | Where the "cả hai" (Both) audio source is selected, the system shall capture the microphone and system audio simultaneously in the same meeting. | Must | Active | USER-P2-5 | |
| FR-AUD-004 | While the meeting is in the "Đang họp" (In progress) state, the system shall display the input volume level of each audio source being captured. | Should | Active | USER-P2-5 | |
| FR-AUD-005 | If there is no audio input for 30 consecutive seconds (parameter) while the meeting is in the "Đang họp" state, then the system shall warn the user to check the audio source. | Should | Active | USER-P2-5 | The warning does not stop the meeting. |
| FR-AUD-006 | If the microphone device in use is disconnected, then the system shall warn immediately, allow another device to be selected and keep what has been recorded. | Must | Active | USER-P2-5 | |
| FR-AUD-007 | If the operating system has not granted permission to use the microphone or to capture system audio, then the system shall not start the meeting, shall notify the user and shall guide the user on how to grant the permission. | Must | Active | B4 | Especially on macOS. |

#### 3.1.3 Speech recognition and translation (TRN)

A **sentence** is the unit of recognition and translation. A sentence has two states: `Tạm` (Interim: still being spoken, content may still change) and `Đã chốt` (Finalized).

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-TRN-001 | While the meeting is in the "Đang họp" (In progress) state, the system shall convert the captured speech into source text in real time. | Must | Active | B1 | Latency: NFR-PERF-001. |
| FR-TRN-002 | While the speaker has not finished the sentence, the system shall display the interim text of that sentence and update it as more speech is received. | Must | Active | USER-P2-7 | Interim text is displayed in a different style from finalized sentences. |
| FR-TRN-003 | When a sentence has been fully recognized, the system shall finalize the sentence content and replace the interim text with the finalized content. | Must | Active | USER-P2-7 | |
| FR-TRN-004 | When finalizing a sentence, the system shall segment the speech into sentences and add punctuation appropriate to the sentence's language. | Must | Active | USER-P2-7 | |
| FR-TRN-005 | When a sentence in the source language is finalized, the system shall translate that sentence into the target language and display the translation. | Must | Active | B1, B3 | Latency: NFR-PERF-002. |
| FR-TRN-006 | While a source-language sentence is still in the `Tạm` (Interim) state, the system shall display an interim translation and replace it with the translation of the finalized sentence when the sentence is finalized. | Should | Active | USER-P2-18 | Lets the user see the content sooner. |
| FR-TRN-007 | When there are translated sentences that have not yet been checked, the system shall re-check the translations of those sentences by context (preceding sentences in the same meeting, the meeting topic, the selected glossaries) and shall replace the translation when the checked version differs from the machine translation. | Must | Active | B6, USER-P2-7, USER-P4-6 | Amended v1.2: context is applied at the check step, not at the real-time translation step. The translation is replaced **directly in the translation cell** of the two-pane screen, the mini window (if the sentence is currently shown) and the transcript stored on the computer (confirmed by the user on 2026-12-07). |
| FR-TRN-008 | When performing recognition and translation, the system shall apply the entries of the glossaries selected for the meeting. | Must | Active | B6, USER-P2-1 | See FR-GLO. |
| FR-TRN-009 | If a finalized sentence is not in the source language, then the system shall display the source text without translating it, and shall show "Không dịch (khác ngôn ngữ nguồn)" (Not translated (different from the source language)) in the translation pane. | Must | Active | USER-P2-6 | |
| FR-TRN-010 | When a sentence is finalized, the system shall store in the meeting transcript: source text, language, translation, timestamp, speaker label, audio source. | Must | Active | B7 | |
| FR-TRN-011 | If translating a sentence fails, then the system shall keep the source text, mark the sentence "Chưa dịch" (Not translated) and automatically retranslate it when the service becomes available again. | Must | Active | USER-P2-18 | |
| FR-TRN-012 | If the Internet connection is lost or the third-party service does not respond during the meeting, then the system shall display a connection-loss warning until the connection is restored. | Must | Active | USER-P2-18 | Handling of the audio: FR-TRN-014, 015. |
| FR-TRN-013 | If the recognition confidence of a sentence is below the threshold (parameter), then the system shall mark that sentence as "có thể chưa chính xác" (may be inaccurate). | Should | Active | B6, USER-P2-18 | Helps the user know which sentences to ask about again. |
| FR-TRN-014 | While the connection to the third-party service is lost and the meeting is in the "Đang họp" state, the system shall continue capturing audio and buffer the audio temporarily on the computer. | Must | Active | USER-P2-19 | Limit on the buffered duration: NFR-REL-002. |
| FR-TRN-015 | When the connection is restored, the system shall perform catch-up recognition and translation of the buffered audio, insert the sentences in the correct chronological position, then delete the temporary audio. | Must | Active | USER-P2-19 | The temporary audio is not an audio recording file (USER-P2-1). |
| FR-TRN-016 | If the meeting ends while unprocessed temporary audio remains, then the system shall perform the catch-up processing as soon as a connection is available, and only then generate the memo for that meeting. | Must | Active | USER-P2-19 | |
| FR-TRN-017 | If the connection loss lasts longer than 10 minutes (parameter), then the system shall warn the user, stop buffering further audio and record in the transcript the time period that has no content. | Must | Active | USER-P3-4 | The audio buffered during the first 10 minutes is still catch-up translated. |
| FR-TRN-018 | When displaying a translation, the system shall display the sentence's check status: "Dịch máy (chưa kiểm tra)" (Machine translation (not checked)), "Đã kiểm tra" (Checked) or "Đã sửa theo ngữ cảnh" (Corrected by context). | Must | Active | USER-P4-6 | |
| FR-TRN-019 | While the meeting is in the "Đang họp" state, the system shall send unchecked sentences for checking in batches, every 20 seconds or when 8 sentences have accumulated (parameter), whichever comes first. | Must | Active | USER-P4-6 | BA proposal. |
| FR-TRN-020 | When the translation of a sentence is replaced after the check, the system shall highlight that sentence for 5 seconds (parameter) and allow the user to view the original machine translation. | Should | Active | USER-P4-6 | BA proposal. |
| FR-TRN-021 | If the check cannot be performed (Claude Code not installed/not signed in, plan quota exhausted, error), then the system shall keep the machine translation with the "chưa kiểm tra" (not checked) status, notify the user once and continue the meeting. | Must | Active | USER-P4-6 | |
| FR-TRN-022 | When the meeting ends, the system shall perform a catch-up check of every sentence still "chưa kiểm tra" before generating the memo; translations that the user has edited manually shall not be overwritten. | Must | Active | USER-P4-5, USER-P4-6 | |

#### 3.1.4 Speaker diarization (SPK)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-SPK-001 | When finalizing a sentence, the system shall automatically assign a speaker label of the form "Người nói N" (Speaker N); the same voice within a meeting has the same label. | Must | Active | USER-P2-1, USER-P2-8 | Accuracy: NFR-ACC-003. |
| FR-SPK-002 | When the user renames a speaker label, the system shall apply the new name to every sentence with that label in the meeting, including existing sentences and subsequent ones. | Must | Active | USER-P2-8 | Can be renamed during and after the meeting. |
| FR-SPK-003 | When the user changes the speaker label of a specific sentence, the system shall change the label of that sentence only. | Should | Active | USER-P2-18 | Corrects cases where the app assigns the wrong speaker. |
| FR-SPK-004 | Where the "cả hai" (Both) audio source is selected, the system shall record the audio source ("Micro" (Microphone) or "Online") of each sentence. | Should | Active | USER-P2-5 | |
| FR-SPK-005 | If the speaker of a sentence cannot be determined, then the system shall assign the label "Không xác định" (Unknown). | Should | Active | USER-P2-18 | |

#### 3.1.5 Two-pane display (DSP)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-DSP-001 | While the meeting is in the "Đang họp" (In progress) or "Tạm dừng" (Paused) state, the system shall display two panes: the source text pane and the translation pane. | Must | Active | B5 | |
| FR-DSP-002 | When displaying a sentence, the system shall place the translation aligned with the corresponding source sentence. | Must | Active | USER-P2-9 | |
| FR-DSP-003 | When displaying a sentence, the system shall also display its timestamp and speaker label. | Must | Active | USER-P2-9 | |
| FR-DSP-004 | When a new sentence arrives, the system shall auto-scroll both panes to the latest sentence. | Must | Active | USER-P2-9 | |
| FR-DSP-005 | When the user scrolls up to view earlier sentences, the system shall stop auto-scrolling and display a "Về câu mới nhất" (Jump to latest) button. | Must | Active | USER-P2-9 | |
| FR-DSP-006 | When the user clicks "Về câu mới nhất", the system shall scroll to the latest sentence and re-enable auto-scroll. | Must | Active | USER-P2-9 | |
| FR-DSP-007 | When the user scrolls one pane, the system shall scroll the other pane to the same sentence position. | Must | Active | USER-P2-9 | Consequence of FR-DSP-002. |
| FR-DSP-008 | When the user changes the font size, the system shall apply it immediately to both panes and keep that font size for subsequent sessions. | Should | Active | USER-P2-9 | |
| FR-DSP-009 | When the user selects a left-right or top-bottom layout, the system shall arrange the two panes in the selected layout and keep it for subsequent sessions. | Should | Active | USER-P2-9 | |
| FR-DSP-010 | When the user marks or unmarks a sentence as important, the system shall save the marking status and display marked sentences differently from normal sentences. | Must | Active | USER-P2-10 | The memo prioritizes marked sentences (FR-MEMO). |
| FR-DSP-011 | When the user enables mini-window mode, the system shall display a compact window that always stays on top of other windows, containing the translations of the 3 most recent sentences (parameter). | Must | Active | USER-P2-10 | Used when the meeting application is in full screen. |
| FR-DSP-012 | When the user disables mini-window mode, the system shall return to the full two-pane screen without interrupting the meeting. | Must | Active | USER-P2-10 | |
| FR-DSP-013 | When the user enters a manual note during the meeting, the system shall save the note with a timestamp to the meeting. | Should | Active | USER-P2-10 | Notes are included in the memo. |
| FR-DSP-014 | When the user selects text in the source text pane or the translation pane and chooses "Sao chép" (Copy), the system shall put that text on the clipboard. | Could | Active | USER-P2-10 | |
| FR-DSP-015 | While the meeting has started but there are no sentences yet, the system shall display the "Đang nghe…" (Listening…) status in both panes. | Should | Active | USER-P2-18 | |

#### 3.1.6 Glossary (GLO)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-GLO-001 | When the user creates a glossary, the system shall require the glossary name to be entered. | Must | Active | USER-P2-11 | The name must not duplicate another glossary's name. |
| FR-GLO-002 | When the user renames or deletes a glossary, the system shall perform that action; for deletion, the system shall ask for confirmation first. | Must | Active | USER-P2-11 | Deleting a glossary does not affect the transcripts of existing meetings. |
| FR-GLO-003 | When the user adds a term to a glossary, the system shall allow entry of the source term, the language of the source term and a fixed translation into at least one of the other two languages. | Must | Active | B6, USER-P2-11 | |
| FR-GLO-004 | When the user edits or deletes a term, the system shall save the change to the glossary. | Must | Active | USER-P2-11 | |
| FR-GLO-005 | If the source term already exists in the same glossary with the same language, then the system shall report the duplicate and not save. | Must | Active | USER-P2-18 | |
| FR-GLO-006 | When the user creates a meeting, the system shall allow the selection of zero, one or more glossaries to apply to the meeting. | Must | Active | USER-P2-11 | The previous selection is remembered per FR-MEET-006. |
| FR-GLO-007 | If the selected glossaries contain the same source term with different translations, then the system shall warn at selection time and use the translation from the glossary selected first. | Should | Active | USER-P2-18 | |
| FR-GLO-008 | When the user edits a glossary during a meeting, the system shall apply the change to the sentences recognized after the time of the edit. | Should | Active | USER-P2-18 | Earlier sentences are not automatically retranslated. |
| FR-GLO-009 | When the user selects "Tải file mẫu" (Download template), the system shall provide a sample Excel file for importing a glossary. | Must | Active | USER-P2-11 | |
| FR-GLO-010 | When the user imports an Excel file that matches the template into a glossary, the system shall add the valid rows to that glossary. | Must | Active | USER-P2-11 | |
| FR-GLO-011 | If the imported file contains invalid rows (missing source term, missing translation, duplicate), then the system shall skip those rows and display the list of failed rows with their reasons. | Must | Active | USER-P2-18 | If the whole file does not match the template, no rows are imported. |
| FR-GLO-012 | When the user exports a glossary, the system shall create an Excel file in exactly the import template format. | Must | Active | USER-P2-11 | Used for sharing with colleagues (USER-P1-5). |
| FR-GLO-013 | When the user highlights a passage in the transcript and selects "Thêm vào từ điển" (Add to glossary), the system shall open the add-term form with the source term and language prefilled. | Could | Active | USER-P2-11 | |

#### 3.1.7 Meeting history (HIS)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-HIS-001 | When the user opens "Lịch sử" (History), the system shall display the list of meetings stored on the computer, newest first, each row containing: name, customer, start date and time, duration, source → target language, status, whether a memo exists. | Must | Active | B7, USER-P2-12 | |
| FR-HIS-002 | When the user searches, the system shall filter the list by meeting name, customer, date range and keywords contained in the source text, translation, notes or memo. | Must | Active | USER-P2-12 | |
| FR-HIS-003 | If no meeting matches the search criteria, then the system shall display the message "Không tìm thấy cuộc họp phù hợp" (No matching meetings found). | Should | Active | USER-P2-18 | |
| FR-HIS-004 | When the user opens a meeting in the history, the system shall display the meeting information, the two-pane transcript per FR-DSP-002/003, the marked sentences, the manual notes and the memo (if any). | Must | Active | B7 | |
| FR-HIS-005 | When the user edits the source text of a sentence that is in the source language, the system shall save the new content and let the user choose to retranslate that sentence. | Must | Active | USER-P2-7 | |
| FR-HIS-006 | When the user edits the translation of a sentence, the system shall save the new translation. | Must | Active | USER-P2-7 | |
| FR-HIS-007 | When a sentence is edited manually, the system shall mark that sentence as "đã sửa" (edited). | Should | Active | USER-P2-18 | Distinguishes machine-generated content from human edits. |
| FR-HIS-008 | When the user edits the meeting information (name, customer, participants, topic), the system shall save the new information. | Must | Active | USER-P2-4 | |
| FR-HIS-009 | When the user opens an ended meeting, the system shall allow renaming speakers and marking important sentences, as during the meeting. | Should | Active | USER-P2-8, USER-P2-10 | |
| FR-HIS-010 | When the user chooses to delete one or more meetings, the system shall ask for confirmation, then permanently delete the transcripts, notes and memos of those meetings. | Must | Active | USER-P2-12 | No recycle bin. |
| FR-HIS-011 | While a meeting is in the "Gián đoạn" (Interrupted) state, the system shall display that state in the list and allow the user to choose "Tiếp tục" (Resume) or "Kết thúc" (End) for the meeting. | Must | Active | USER-P2-4 | Related to FR-MEET-016. |
| FR-HIS-012 | While a meeting is in the "Đang họp" (In progress) or "Tạm dừng" (Paused) state, the system shall not allow that meeting to be deleted. | Must | Active | USER-P2-18 | |

#### 3.1.8 Summary memo (MEMO)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-MEMO-001 | When the meeting moves to the "Đã kết thúc" (Ended) state, the system shall automatically generate a memo in Vietnamese, regardless of the meeting's source and target languages. | Must | Active | B7, USER-P2-13, USER-P2-14 | |
| FR-MEMO-002 | When generating a memo, the system shall include at the top of the memo: meeting name, date and time, duration, customer, participants, topic. | Must | Active | USER-P2-18 | |
| FR-MEMO-003 | When generating a memo, the system shall produce all 4 parts: "Tóm tắt nội dung chính" (Summary of main points), "Quyết định / điểm thống nhất" (Decisions / agreed points), "Việc cần làm" (Action items), "Vấn đề còn mở" (Open issues). | Must | Active | USER-P2-13 | |
| FR-MEMO-004 | When generating the "Việc cần làm" part, the system shall record for each item: owner, description, due date; any of this information that was not mentioned in the meeting shall be recorded as "chưa rõ" (unclear). | Must | Active | USER-P2-13 | |
| FR-MEMO-005 | If the meeting has no content for a part of the memo, then the system shall write "Không có" (None) in that part. | Must | Active | USER-P2-18 | Do not fabricate content. |
| FR-MEMO-006 | When generating a memo, the system shall prioritize the content of the sentences marked as important and the user's manual notes. | Must | Active | USER-P2-10 | |
| FR-MEMO-007 | When generating a memo, the system shall attach to each point in the memo the timestamp of the source sentence in the transcript, and when the user clicks that timestamp, shall navigate to the corresponding sentence. | Should | Active | B6, USER-P2-18 | To verify the memo against what was actually said. |
| FR-MEMO-008 | When generating a memo, the system shall use the manually edited content of the transcript (if any). | Must | Active | USER-P2-7 | |
| FR-MEMO-009 | When the user edits the memo, the system shall save the edited content. | Must | Active | USER-P2-18 | |
| FR-MEMO-010 | When the user selects "Tạo lại memo" (Regenerate memo), the system shall warn that the current memo (including manually edited parts) will be replaced, and shall regenerate it only after the user confirms. | Must | Active | USER-P2-18 | |
| FR-MEMO-011 | If memo generation fails, then the system shall report the error, keep the existing memo (if any) and allow the user to retry. | Must | Active | USER-P2-18 | |
| FR-MEMO-012 | When the user selects "Tạo memo" (Generate memo) for an "Đã kết thúc" meeting that has no memo, the system shall generate the memo per FR-MEMO-001..008. | Must | Active | USER-P2-14 | Covers the cases where automatic generation failed or an interrupted meeting was ended while offline. |
| FR-MEMO-013 | If the memo cannot be generated with Claude Code, then the system shall allow the user to copy the prompt together with the transcript to generate the memo in another Claude application, and to paste the result in as the meeting's memo. | Must | Active | USER-P4-5 | |

#### 3.1.9 File export (EXP)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-EXP-001 | When the user selects "Xuất" (Export) for an "Đã kết thúc" (Ended) meeting, the system shall allow the selection of the export content: memo, transcript, or both. | Must | Active | USER-P1-5, USER-P2-15 | |
| FR-EXP-002 | When the user confirms the export, the system shall create a Word (.docx) file and let the user choose the save location. | Must | Active | USER-P2-15 | Default file name: meeting name + date. |
| FR-EXP-003 | When creating the export file, the system shall include the meeting information at the top of the file: name, date and time, duration, customer, participants, topic, source → target language. | Must | Active | USER-P2-18 | |
| FR-EXP-004 | When exporting the transcript, the system shall write each sentence with: timestamp, speaker, source text, translation; sentences marked as important are highlighted; manual notes are inserted according to their timestamps. | Must | Active | USER-P2-9, USER-P2-10 | |
| FR-EXP-005 | If the user chooses to export the memo for a meeting that has no memo, then the system shall notify the user and allow the user to generate the memo first. | Must | Active | USER-P2-18 | |
| FR-EXP-006 | If the file cannot be saved (no write permission, disk full), then the system shall report the error and allow another save location to be chosen. | Must | Active | USER-P2-18 | |
| FR-EXP-007 | While the meeting is in the "Đang họp" (In progress), "Tạm dừng" (Paused) or "Gián đoạn" (Interrupted) state, the system shall not allow that meeting to be exported. | Must | Active | USER-P2-18 | |

#### 3.1.10 Third-party service configuration (CFG)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-CFG-001 | When the user enters the API key of the speech recognition and translation service (Soniox) in "Cài đặt" (Settings) and clicks "Lưu" (Save), the system shall validate the API key with the corresponding service and report whether the API key is valid or invalid. | Must | Active | B8, USER-P2-16, USER-P4-4, USER-P4-7 | Amended v1.3. If there is no network, report "chưa kiểm tra được" (could not be verified). |
| FR-CFG-002 | If the API key is invalid, then the system shall not save the API key and shall report the reason returned by the service. | Must | Active | USER-P2-16 | |
| FR-CFG-003 | When displaying a saved API key, the system shall mask the API key, showing only its last 4 characters. | Must | Active | USER-P2-18 | Secure storage: NFR-SEC-002. |
| FR-CFG-004 | When the user replaces or deletes the API key, the system shall apply the change from the next meeting. | Must | Active | USER-P2-16 | |
| FR-CFG-005 | While there is no valid API key for the speech recognition and translation service, the system shall not allow a meeting to start and shall guide the user to enter the missing API key. | Must | Active | USER-P2-16, USER-P4-1 | Amended v1.3. A missing Claude Code does not block the meeting (FR-TRN-021). |
| FR-CFG-006 | If the service rejects the API key (expired, revoked) or reports that the quota has been exhausted during a meeting, then the system shall clearly state which service and why, guide the user to check the service account, and keep what has been recorded. | Must | Active | USER-P2-18, USER-P4-1 | Amended v1.1. |
| FR-CFG-007 | When the user opens "Cài đặt" or "Kiểm tra thiết bị" (Device check), the system shall check whether Claude Code is installed and signed in on the computer, report the status and provide installation/sign-in guidance. | Must | Active | USER-P4-5, USER-P4-6 | |

#### 3.1.11 Installation, updates and general settings (SYS)

| ID | Requirement | Priority | Status | Source | Notes / rules |
|---|---|---|---|---|---|
| FR-SYS-001 | The system shall provide installers for Windows, macOS and Linux. | Must | Active | B4, CON-01 | Operating system versions: NFR-COMP-001. |
| FR-SYS-002 | When the app starts and an Internet connection is available, the system shall check for a new version and notify the user if one exists. | Must | Active | USER-P2-17 | |
| FR-SYS-003 | When the user selects "Cập nhật" (Update), the system shall install the new version and preserve the meeting history, glossaries, API keys and settings. | Must | Active | USER-P2-17 | |
| FR-SYS-004 | While a meeting is in the "Đang họp" (In progress) or "Tạm dừng" (Paused) state, the system shall not install updates. | Must | Active | USER-P2-17 | |
| FR-SYS-005 | If the update fails, then the system shall keep the current version working normally and report the error. | Must | Active | USER-P2-18 | |
| FR-SYS-006 | When the user selects "Kiểm tra thiết bị" (Device check), the system shall allow a test capture from the selected audio source, and display the audio level and the test recognition text. | Must | Active | USER-P2-17 | |
| FR-SYS-007 | When the user selects "Kiểm tra thiết bị", the system shall check the Internet connection and the API key, and report the result of each item. | Must | Active | USER-P2-17 | |
| FR-SYS-008 | The system shall display the user interface (menus, buttons, messages) in Vietnamese. | Must | Active | USER-P2-17 | |
| FR-SYS-009 | When the user uninstalls the app, the system shall ask the user whether to delete the data (history, glossaries, API keys) or keep it. | Should | Active | USER-P2-18 | |
### 3.2 External interface requirements

Requirement level. The specific connection methods are proposed by Design (Appendix C).

#### 3.2.1 User interface (requirement level)
| ID | Screen / component | Purpose | Related FRs |
|---|---|---|---|
| IF-UI-01 | Create meeting | Enter information, select languages, audio source, glossaries | FR-MEET-001..007, FR-GLO-006 |
| IF-UI-02 | Two-pane meeting screen | Follow the source text and translation, control the meeting | FR-DSP, FR-TRN, FR-MEET-009..014 |
| IF-UI-03 | Always-on-top mini window | Read translations while the meeting application is in full screen | FR-DSP-011, 012 |
| IF-UI-04 | Meeting history | List, search, delete | FR-HIS-001..003, 010 |
| IF-UI-05 | Meeting details | View/edit the transcript, memo, export file | FR-HIS-004..009, FR-MEMO, FR-EXP |
| IF-UI-06 | Glossary | Manage glossaries and terms, Excel import/export | FR-GLO |
| IF-UI-07 | Settings | API key, updates | FR-CFG, FR-SYS-002..005 |
| IF-UI-08 | Device check | Test the microphone, system audio, connection | FR-SYS-006, 007 |

Detailed screen list and screen flows: use the `myself-screen-sitemap` skill with this SRS as input.

#### 3.2.2 Hardware interfaces
| ID | Device | Direction | Requirement | Source |
|---|---|---|---|---|
| IF-HW-01 | Microphone (built-in, external, headset) | In | Capture speech; the device is selectable | USER-P2-5 |
| IF-HW-02 | The computer's audio output | In | Capture system audio (online meeting applications) | USER-P1-2 |

#### 3.2.3 Software / third-party interfaces
| ID | System / external party | Direction | Information | Timing | Source |
|---|---|---|---|---|---|
| IF-SW-01 | Speech recognition service (Soniox) | Send audio → receive text, language, speaker, confidence; plus the translation if enabled (amended v1.3) | Meeting audio | Continuously while "Đang họp" (In progress); catch-up translation after network loss | B8, USER-P2-16 |
| IF-SW-02 | Real-time translation: Soniox (within the IF-SW-01 stream, glossary via `translation_terms`); fallback Azure AI Translator (amended v1.3) | Audio (Soniox) or sentence + glossary (Azure) → receive translation | Audio / sentence text | Continuously while "Đang họp" | B8, USER-P4-6 |
| IF-SW-03 | Claude Code running in the background on the computer (the user's Claude plan) | Send a batch of sentences + context → receive the checked translations; send the transcript → receive the memo | Sentence text, transcript | Every 20 seconds / 8 sentences during the meeting; when the meeting ends | B7, B8, USER-P4-5, USER-P4-6 |
| IF-SW-04 | Online meeting applications (Zoom, Teams, Meet) | In | Only the audio played on the computer; **no direct integration** | While "Đang họp" | USER-P1-2 |
| IF-SW-05 | Microsoft Word (.docx) | Out | Memo / transcript file | On export | USER-P2-15 |
| IF-SW-06 | Microsoft Excel (.xlsx) | In / out | Glossary file following the template | On glossary import/export | USER-P2-11 |
| IF-SW-07 | Update release location | In | New version information, installer | On app start | USER-P2-17; location: TBD-07 |

IF-SW-01, 02 share one Soniox account (amended v1.3); IF-SW-03 uses the Claude Code installed on the computer (USER-P4-4).

#### 3.2.4 Communication interfaces
| ID | Requirement | Source |
|---|---|---|
| IF-COM-01 | Internet connection to the third-party services and the update release location, with transport encryption (NFR-SEC-003). | B8, USER-P1-6 |

### 3.3 Non-functional requirements

`USER-P3-<n>` is a decision made by the user in Phase 3 (2026-12-07):

| ID | Decision |
|---|---|
| USER-P3-1 | Translation accuracy: ≥ 90% of sentences translated with the correct meaning; mandatory for clear audio, only measured and reported for noisy rooms. |
| USER-P3-2 | Latency: ≤ 3 seconds from the end of a sentence until its translation is displayed. |
| USER-P3-3 | Longest meeting that must run stably: 4 hours. |
| USER-P3-4 | Buffer audio temporarily during network loss for at most 10 minutes. |
| USER-P3-5 | Data on the computer is encrypted and bound to the computer's login account; no separate PIN is required. |
| USER-P3-6 | Operating systems: Windows 10/11, macOS 13 or later, Ubuntu 22.04 or later. |
| USER-P3-7 | Crash / unexpected shutdown: at most the last 10 seconds of content is lost. |

| ID | Category | Requirement (metric, threshold, condition) | Priority | Source |
|---|---|---|---|---|
| NFR-ACC-001 | Translation accuracy | ≥ 90% of the sentences of the **post-check translation** are rated "correct meaning" by a person fluent in both languages, measured on a sample set of real meetings for each translation direction in {Japanese→Vietnamese, Vietnamese→Japanese, English→Vietnamese, Vietnamese→English, Japanese→English, English→Japanese}, under clear audio conditions: online meetings or in-person meetings with a good microphone, one speaker at a time. The rate of the machine translation (before the check) is measured and reported, with no threshold. | Must | B6, USER-P3-1, USER-P4-6; sample set: TBD-02 |
| NFR-ACC-002 | Translation accuracy | For noisy meeting rooms or multiple overlapping speakers, the rate of sentences translated with the correct meaning is measured and reported using the same method as NFR-ACC-001; no mandatory threshold. | Should | USER-P3-1 |
| NFR-ACC-003 | Speaker diarization accuracy | ≥ 85% of sentences attributed to the correct speaker, meetings of ≤ 4 people, clear audio. *(Proposed value applied provisionally, finalized after C02.)* | Must | USER-P2-8; TBD-04 |
| NFR-ACC-004 | Speech recognition accuracy | Clear audio: Japanese CER ≤ 10%, English WER ≤ 10%, Vietnamese WER ≤ 15%. *(Proposed, applied provisionally, finalized after C02.)* | Must | B6; TBD-04 |
| NFR-ACC-005 | Terms | 100% of the terms in the selected glossaries, when correctly recognized, are translated exactly per the fixed translation in the glossary, measured on the sample set. | Must | B6, USER-P2-11 |
| NFR-PERF-001 | Performance | The first interim text is displayed within ≤ 1.5 seconds from when the speaker starts speaking, on a stable network. *(Proposed, applied provisionally.)* | Should | USER-P2-7; TBD-10 |
| NFR-PERF-002 | Performance | The translation of a finalized sentence is displayed within ≤ 3 seconds from when the speaker finishes the sentence for ≥ 90% of sentences, and within ≤ 5 seconds for ≥ 99% of sentences, on a stable network. *(The percentages are proposed values applied provisionally.)* | Must | B1, USER-P3-2; TBD-03 |
| NFR-PERF-003 | Performance | Memo generation completes within ≤ 60 seconds for a 1-hour meeting and ≤ 3 minutes for a 4-hour meeting; the content is displayed progressively during generation. *(Proposed, applied provisionally.)* | Should | TBD-08 |
| NFR-PERF-004 | Performance | Minimum machine: 4-core CPU, 8 GB RAM; during a meeting the app uses ≤ 15% average CPU and ≤ 600 MB RAM, and does not make a meeting application running at the same time stutter. *(Proposed, applied provisionally.)* | Must | USER-P1-2; TBD-09 |
| NFR-PERF-005 | Performance | While Claude Code is available, ≥ 90% of sentences reach the "Đã kiểm tra" (Checked) or "Đã sửa theo ngữ cảnh" (Corrected by context) status within ≤ 30 seconds of the sentence being finalized. *(Proposed, applied provisionally.)* | Should | USER-P4-6 |
| NFR-CAP-001 | Capacity | A continuous 4-hour meeting still meets NFR-PERF-002 and does not cause the app to hang or exit. | Must | USER-P3-3 |
| NFR-REL-001 | Reliability | When the app or the computer shuts down unexpectedly, no more than the last 10 seconds of finalized content is lost. | Must | USER-P3-7 |
| NFR-REL-002 | Reliability | When the connection is lost, the app buffers audio temporarily for at most 10 minutes for catch-up translation (FR-TRN-014..017). | Must | USER-P3-4 |
| NFR-SEC-001 | Security | Meeting history, notes, memos and glossaries are stored encrypted on the computer, bound to the operating system login account; data files copied to another computer or account cannot be read. | Must | USER-P3-5 |
| NFR-SEC-002 | Security | API keys are stored encrypted using the same mechanism as NFR-SEC-001, and are not written to logs or exported files. | Must | USER-P2-16, USER-P2-18 |
| NFR-SEC-003 | Security | All data sent to third-party services and to the update release location is encrypted in transit. Specific standard: Basic Design. | Must | USER-P1-6 |
| NFR-SEC-004 | Security | The recognition and translation services used for meetings have terms stating that content is not used for training. Verified in C02 (amended v1.3): Soniox states "never used to improve Soniox models", and its real-time mode does not store audio or text (docs.soniox.com/security-and-privacy). For Claude Code on a personal plan, the setting that allows Anthropic to use data to improve its models must be turned off; the app reminds the user to check this setting during setup (FR-CFG-007). | Must | CON-03, USER-P1-6, USER-P4-4; TBD-12 |
| NFR-SEC-005 | Security | Temporarily buffered audio (FR-TRN-014) is deleted from the computer immediately after the catch-up translation completes or when the meeting is deleted. | Must | USER-P2-1, USER-P2-19 |
| NFR-COMP-001 | Compatibility | Runs on Windows 10, Windows 11, macOS 13 or later, Ubuntu 22.04 or later. Other Linux distributions are not committed to and not tested. | Must | B4, USER-P3-6 |
| NFR-COMP-002 | Compatibility | Can capture the audio of Zoom, Microsoft Teams, Google Meet (desktop and in-browser versions) on all three operating systems. | Must | USER-P1-2 |
| NFR-L10N-001 | Localization | Displays and exports Vietnamese with diacritics, Japanese script (Kanji, Hiragana, Katakana) and English correctly, without font errors. | Must | B2 |
| NFR-USE-001 | Usability | Vietnamese UI (FR-SYS-008). Learnability target: none yet, to be proposed in Basic Design. | Should | USER-P2-17 |
| NFR-OBS-001 | Operations | Error logs are written on the computer for IT support, and do not contain meeting content or API keys. Details: Basic Design. | Should | NFR-SEC-002 |

### 3.4 Other requirements
| ID | Category | Requirement | Source |
|---|---|---|---|
| OR-01 | Data retention | Meetings are kept until the user deletes them; there is no time-based automatic deletion. | USER-P2-12 |
| OR-02 | Legal | Recording meeting content (voice, customers' personal information) and sending it to services located abroad must be confirmed by the company's legal/security department as compliant with personal data protection regulations (Vietnam: Decree 13/2023/NĐ-CP; Japanese customers: APPI) and with the contracts/NDAs with the customer. | TBD-06 |
| OR-03 | Recording notice | The user is reminded to inform the participants before each meeting (FR-MEET-007). Whether written consent is required: TBD-06. | USER-P2-4 |

## Appendix A — Glossary
| Term | Meaning |
|---|---|
| Meeting | One session of app use from "Bắt đầu" (Start) to "Kết thúc" (End), comprising the transcript, notes and memo. |
| Source / target language | The language being translated / the language of the translation. One-way translation source → target. |
| Interim sentence / finalized sentence | A sentence still being spoken, whose content may still change / a sentence that has been completed, whose content is fixed. |
| Transcript | All finalized sentences of a meeting: source text, translation, time, speaker. |
| Memo | A summary in Vietnamese: summary, decisions, action items, open issues. |
| System audio | Audio played on the computer (e.g. the sound of an online meeting application). |
| Glossary | A list of source terms and their fixed translations, helping recognition and translation to be accurate. |
| API key | Access code for a third-party service, issued by IT. |
| PoC | A quick trial to measure actual accuracy and latency before finalizing. |
| STT | Speech-to-text, speech recognition. |

## Appendix B — Open questions / TBD
| ID | Content | Impact if not resolved | Proposed responder | v1.1 proposal (applied provisionally for implementation) |
|---|---|---|---|---|
| TBD-01 | Current-state data: the current average time to write the minutes of one meeting, to set the target for G-4. | The benefit of the memo cannot be measured. | User / manager | Skip the current-state measurement (personal project). G-4 target: from the end of the meeting until minutes ready to send ≤ 15 minutes (including memo review time). |
| TBD-02 | Accuracy measurement sample set: number of meetings/sentences per translation direction, who provides it, who rates "correct meaning". | NFR-ACC-001 cannot be accepted. | User + QA | Self-record (with consent) sample meeting/conversation segments: Japanese→Vietnamese and English→Vietnamese ≥ 200 sentences per direction; the other 4 directions ≥ 50 sentences per direction. Raters: you + 1 person who knows the language (interpreter/colleague). Scale: correct meaning / minor error / wrong meaning; only "correct meaning" counts as a pass. |
| TBD-03 | The percentage of sentences that must meet the ≤ 3 seconds latency (e.g. 90% or 95% of sentences). | NFR-PERF-002 cannot be tested yet. | User, after the PoC | ≥ 90% of sentences ≤ 3 seconds, ≥ 99% of sentences ≤ 5 seconds (incorporated into NFR-PERF-002). |
| TBD-04 | Accuracy targets for speech recognition and speaker diarization. | No criteria for choosing a provider. | PoC | JA CER ≤ 10%, EN WER ≤ 10%, VI WER ≤ 15%; correct speaker for ≥ 85% of sentences (incorporated into NFR-ACC-003/004). Finalize after C02. |
| TBD-05 | Third-party service provider, budget and who pays the usage costs. | Blocks the PoC and the development of translation. | Manager / IT | Amended v1.3: Soniox recognition + translation, pay-as-you-go (~$0.12–0.18/meeting hour per audio source, see USER-P4-7) + Claude Code using the existing Claude plan. The user pays. Details: architecture.md §5. |
| TBD-06 | Legal confirmation: recording meeting content and sending it to foreign services (Decree 13/2023, APPI, NDA with the customer); whether written customer consent is required. | The app may not be usable with some customers. | Legal / security | Cannot be resolved by the project itself (legal matter). Provisionally: always inform the participants (FR-MEET-007); for customers with an NDA, ask in advance; if the customer refuses, do not use the app in that meeting. |
| TBD-07 | Release location for the installers and updates (internal server, shared repository…), and who releases them. | FR-SYS-002/003 cannot be implemented yet. | IT | GitHub Releases of a personal repo + electron-updater (ADR-006). |
| TBD-08 | Maximum acceptable memo generation time. | NFR-PERF-003 has no figure. | Basic Design / user | ≤ 60 seconds (1-hour meeting), ≤ 3 minutes (4-hour meeting) (incorporated into NFR-PERF-003). |
| TBD-09 | Minimum machine configuration and CPU/RAM usage limits. | NFR-PERF-004 has no figure. | Basic Design / IT | 4-core CPU, 8 GB RAM; app ≤ 15% average CPU, ≤ 600 MB RAM (incorporated into NFR-PERF-004). |
| TBD-10 | Time until the first interim text is displayed. | NFR-PERF-001 has no figure. | Basic Design | ≤ 1.5 seconds (incorporated into NFR-PERF-001). |
| TBD-11 | Confirm the Should/Could priorities suggested by the BA for the FRs (by default every FR belongs to the MVP). | No basis for cutting scope when the schedule is squeezed. | User | Keep Should/Could as in the SRS. If an earlier release is needed, cut first: FR-DSP-014, FR-GLO-013, FR-SPK-003, FR-SYS-009, FR-DSP-009. |
| TBD-12 | CON-03 requires services to "not retain" data. For personal accounts, the Claude API by default does not use data for training but does retain it temporarily per its policy; "no retention" (ZDR) requires a separate agreement with Anthropic. Azure: to be verified in C02. | May violate CON-03 as literally worded. | User | Applies to both Azure and Claude Code on a personal plan (consumer terms; the setting that allows data to be used to improve models must be turned off). Relax CON-03 to "not used for training; temporary retention for a limited period per the provider's policy"; do not use the app for confidential meetings. Requires your acceptance. |
| TBD-13 | FR-SYS-009 (ask about deleting data on uninstall): the macOS (DMG) and Linux (AppImage) installers have no uninstaller. | FR-SYS-009 is not met on 2 OSs. | User | Windows asks on uninstall; on macOS/Linux a "Xóa toàn bộ dữ liệu" (Delete all data) button in "Cài đặt" (Settings) serves as the replacement. Requires your acceptance. |

## Appendix C — Parking lot (handed over to Basic/Detail Design)
| PL-ID | Topic | Reason for handover |
|---|---|---|
| PL-01 | Selection of the STT, machine translation and summarization providers (checked against CON-03, NFR-ACC, NFR-PERF, cost) | Technical decision, requires a PoC |
| PL-02 | Cross-platform desktop app technology | Technical |
| PL-03 | How to capture system audio on each operating system (macOS may require special permissions/a driver) | Technical, high risk on macOS/Linux |
| PL-04 | Mechanism for on-device data encryption and API key storage | Technical (NFR-SEC-001/002) |
| PL-05 | Auto-update mechanism, installer code signing | Technical (FR-SYS-002..005) |
| PL-06 | Excel glossary template, layout of the exported Word file | Detailed design |
| PL-07 | Confidence threshold for FR-TRN-013 | Depends on the provider |
