# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Electron desktop app for Windows, macOS, Linux; the UI is React running in Chromium. There is no web or mobile version.)

## Users

- **Primary user:** the project owner, using it in their own business meetings with clients who speak Japanese or English. May not understand the client's language. Listens, speaks and glances at the screen at the same time to understand what the client just said.
- **Interpreter** (when present): uses the same features to cross-check their own translation.
- **Client:** only a speaker; does not operate or look at the app.

## Product Purpose

Listen to a meeting (in person through the microphone, or online through the computer's audio), show the source text and the translation in real time in two side-by-side panels, save the whole meeting on the machine and create a Vietnamese memo after the meeting.

Success is when the user understands what the client said almost immediately, trusts the translation enough to cross-check it with an interpreter, loses no information after the meeting, and does not have to write the minutes themselves.

## Positioning

Real-time machine translation (Soniox) is re-checked in the background by Claude Code against the meeting context: any sentence translated poorly is replaced immediately in the translation cell, and the user can clearly see which sentences have been checked or corrected. All data stays on the user's machine, encrypted, with no central server.

## Operating Context

- **In-person meeting:** the laptop sits on the table in front of the user, read at about 50–70 cm. The client sits opposite or beside them and **may glance at the screen**.
- **Online meeting:** Zoom / Teams / Meet runs on the same machine. The user **occasionally shares their screen**, so the app window must be easy to tell apart and hard to share by mistake. There is an always-on-top mini window so the translation can still be followed.
- The user skims while talking: each look lasts only a few seconds, then they look back at the client.
- Meeting rooms are noisy, with several speakers. Internet is required.
- After the meeting: review history, edit the transcript, edit the memo, export to Word to share.

## Capabilities and Constraints

- Languages: Vietnamese, English, Japanese. Each meeting picks one source language and one target language, and the direction can be swapped during the meeting.
- Audio source: microphone, system audio, or both.
- Sentence states: provisional text while speaking, finalised sentence; translation "Dịch máy (chưa kiểm tra)" (Machine translation (not checked)), "Đã kiểm tra" (Checked), "Đã sửa theo ngữ cảnh" (Corrected by context); sentence "có thể chưa chính xác" (may be inaccurate); sentences in a language other than the source language are not translated.
- Speakers are labelled automatically "Người nói N" (Speaker N) and can be renamed.
- During the meeting: pause / resume, swap direction, change audio source, mark important sentences, handwritten notes, always-on-top mini window, adjust font size and left-right / top-bottom layout.
- The UI is **100% Vietnamese**. Displayed content includes Japanese script (kanji, kana) and Vietnamese with diacritics.
- Data on the machine, encrypted. A Soniox key is required; Claude Code (the user's plan) is optional: without it the app can still run meetings, it just does not check translations.
- No accounts, no login, no permissions, no billing.
- Detailed requirements with IDs: `docs/srs.md`; flows: `docs/use-cases.md`.

## Brand Commitments

- App name: **Dịch họp** (Meeting Translator). No mandatory logo or colour.
- **Dark background** for the whole app (chosen by the user on 2026-12-07 to reduce eye strain during long viewing in meetings). There is no light version.

## Evidence on Hand

- No screenshots, real users, accuracy figures or testimonials yet. Do not fabricate figures or praise.
- Accuracy measurements will be in `docs/poc-stt.md` after the measurement suite is run.

## Product Principles

1. **Readable at a glance.** The latest translation is always the easiest thing to find and read on screen; everything else steps back.
2. **Discreet in front of the client.** The client may see the screen, so the UI is not showy, does not draw attention, and does not show noisy warnings when not needed.
3. **Honest about reliability.** Always show which sentences are machine-translated, which have been checked, and which may be wrong. Never make a translation look more certain than it is.
4. **Lose nothing.** Everything saves automatically; network or service errors clearly say how to handle them but do not block the meeting unless necessary.
5. **Few actions during the meeting.** Things done during a meeting must be quick to click, without careful reading.

## Accessibility & Inclusion

- The font size of the two panels is adjustable and remembered for next time (FR-DSP-008).
- Japanese text and Vietnamese with diacritics must display clearly at the smallest allowed size.
- Never use colour alone to signal sentence state; always pair it with text or an icon.
