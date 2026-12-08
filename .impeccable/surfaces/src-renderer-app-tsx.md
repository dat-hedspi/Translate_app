---
version: 1
slug: "src-renderer-app-tsx"
primary_target: "src/renderer/App.tsx"
related_targets: ["src/renderer/pages/HomePage.tsx","src/renderer/pages/SettingsPage.tsx"]
---

## Scope

The whole "Dịch họp" (Meeting Translator) app (Electron main window). Mode: **Operate**. First screens using this direction: Settings + main screen (C05); later screens (create meeting, two panels, history, memo, mini window) continue with it.

User: a project owner in a meeting with Japanese/English clients, glancing at the screen for a few seconds at a time; clients may see the screen. Dark background at the user's request (less eye strain), not to be changed.

## Direction contract

THESIS: The screen is a bilingual sign board at a Japanese train station: one board per language, language codes (JA / EN / VI) printed like line codes, information readable at a glance. Rejects the chat-bubble-with-avatar style and the rounded-card dashboard style.

OWN-WORLD: Charcoal-navy background #14181F, board #1A2029, board head #222A35, top bar #1E2530 with a 3px rail-green #3BA776 bottom rule. Text #F2F3F5, secondary #A5AEBB. Language codes are bold-text chips on a light background with 3px rounding. Speakers are short colour bars like line colours. Corner radius 3–4px, no drop shadows, no gradients. Be Vietnam Pro for Vietnamese/English text, system CJK font for Japanese, tabular numerals.

STORY: The user sees immediately whether the app is ready or what is still missing (Soniox key, Claude Code), can fix it on one screen, then start the meeting. During the meeting, they trust each translation to the degree its status label indicates.

FIRST VIEWPORT: Top bar 64px (app name, status, primary button on the right). Main screen: one "Trước khi họp" (Before the meeting) board listing each condition like a train timetable (code, name, status as text + icon), with the "Bắt đầu cuộc họp" (Start meeting) button at the bottom of the board. Settings: boards stacked vertically, each with a board head carrying a code.

FORM: Japanese train-station sign board, position 1 in my list of 7 directions, seed:b670899f13531585.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Left-right / top-bottom layout of the two-panel screen: to be decided in C08.
