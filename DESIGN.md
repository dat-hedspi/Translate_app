---
name: Dịch họp
description: Desktop app for real-time meeting translation between Vietnamese / English / Japanese, readable at a glance like a Japanese train-station sign board, dark background.
colors:
  bg: "#14181f"
  panel: "#1a2029"
  panel-head: "#222a35"
  bar: "#1e2530"
  field: "#2a3340"
  line: "#2c3541"
  line-strong: "#3a4554"
  text: "#f2f3f5"
  text-2: "#a5aebb"
  text-3: "#8e99a8"
  rail: "#3ba776"
  on-rail: "#0e1a14"
  ok: "#6fcf9f"
  warn: "#f0b357"
  bad: "#f28b7d"
  info: "#7db4f5"
typography:
  headline:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.015em"
  board-title:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.5
    letterSpacing: "-0.015em"
  verdict:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.4
  title:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "\"tnum\""
  body-sm:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.5
  code:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.02em"
  caption:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
  meta:
    fontFamily: "'Be Vietnam Pro', 'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', 'Meiryo', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  mono:
    fontFamily: "ui-monospace, 'Cascadia Mono', 'SF Mono', Menlo, monospace"
    fontSize: "0.92em"
    fontWeight: 400
rounded:
  radius: "4px"
  radius-s: "3px"
spacing:
  gap-s: "8px"
  gap-m: "12px"
  row: "16px"
  panel-x: "20px"
  section: "28px"
  page-top: "32px"
components:
  topbar:
    backgroundColor: "{colors.bar}"
    textColor: "{colors.text}"
    height: "64px"
  tab:
    backgroundColor: "transparent"
    textColor: "{colors.text-2}"
    padding: "0 12px"
  tab-active:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    padding: "0 12px"
  plate-ok:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.on-rail}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-warn:
    backgroundColor: "transparent"
    textColor: "{colors.warn}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-bad:
    backgroundColor: "transparent"
    textColor: "{colors.bad}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  plate-muted:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text-2}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "6px 11px"
  button-primary:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.label}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-primary-hover:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
  button-primary-large:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    rounded: "{rounded.radius-s}"
    padding: "13px 20px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    typography: "{typography.label}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-secondary-hover:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.bad}"
    rounded: "{rounded.radius-s}"
    padding: "10px 14px"
  button-disabled:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text-3}"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.text}"
    typography: "{typography.body}"
    rounded: "{rounded.radius-s}"
    padding: "9px 12px"
  code-chip:
    backgroundColor: "{colors.text}"
    textColor: "{colors.bg}"
    typography: "{typography.code}"
    rounded: "{rounded.radius-s}"
    padding: "3px 7px"
  panel:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.radius}"
  panel-head:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.title}"
    padding: "10px 20px"
    height: "48px"
  board-head:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.board-title}"
    padding: "12px 20px"
    height: "60px"
  board-cols:
    textColor: "{colors.text-3}"
    typography: "{typography.caption}"
    padding: "8px 20px"
  board-row:
    backgroundColor: "{colors.panel}"
    padding: "16px 20px"
  board-foot:
    backgroundColor: "{colors.panel-head}"
    typography: "{typography.verdict}"
    padding: "18px 20px"
  status-ok:
    textColor: "{colors.ok}"
    typography: "{typography.label}"
  status-warn:
    textColor: "{colors.warn}"
    typography: "{typography.label}"
  status-bad:
    textColor: "{colors.bad}"
    typography: "{typography.label}"
  status-muted:
    textColor: "{colors.text-2}"
    typography: "{typography.label}"
  notice:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.text}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.radius-s}"
    padding: "11px 14px"
---

# Design System: Dịch họp

## Overview

**Creative North Star: "The Station Board"**

The screen is a bilingual sign board at a Japanese train station at night: one flat board per kind of information, each board with a board head carrying a code printed like a line code, each row read in a single glance. The user is talking with the client, looks at the screen for a few seconds and then looks back, so the visual hierarchy must be clear at once: boards lighter than the background, board heads lighter than boards, conclusions larger than details, states with their own colour and icon.

The dark background is a product commitment (PRODUCT.md); there is no light version. This world is discreet: no drop shadows, no gradients, no frosted glass, no dashboard-style rounded cards, no chat bubbles with avatars. Saturated colour lives only on the top bar: the green rail, the active tab's bar joining the rail, and the status plate on the right. The primary action is a white sign with dark text.

The first build (C05) comprises the top bar, the "Trước khi họp" (Before the meeting) screen (a timetable board listing the STT / AI / DB conditions, with JA / EN / VI plates in the board head) and the "Cài đặt" (Settings) screen (boards stacked vertically). The two-panel screen (C08) reuses this world and is described at the end of the Components section.

**Key Characteristics:**
- Flat boards layered by tone on a charcoal-navy background, no shadows.
- Bold-text code chips on a light background (STT, AI, DB, JA, EN, VI), like train line codes.
- States are always icon + text in the same colour, never colour alone.
- The top bar is the "line": a 3px green rail, the active tab is a station with a bar joining the rail, the status plate at the end.
- Small 3–4px corner radius, thin 1px borders, medium density, tabular numerals.

## Colors

A cool dark palette, nearly monochrome charcoal-navy, with four muted status colours and one station green as the rail.

### Primary
- **Rail Green** (`rail`): the top bar's bottom rule (3px), the active tab's bottom bar (6px, joining the rail), background of the "Sẵn sàng họp" (Ready for meeting) plate, the 2px focus ring, text caret colour, `accent-color` of system controls, text selection background (mixed at 35%).
- **On-Rail Ink** (`on-rail`): text and icons on a `rail` background (the ready plate; C08: the "ĐANG HỌP" (IN MEETING) label).

### Secondary
- **Sign White** (`text`): primary text, and also the background of the primary button and code chips ("white sign, dark text").

### Tertiary (status colours)
- **Clear Jade** (`ok`): checked, ready, encrypted, in the page body. C08: "Đã kiểm tra" (Checked).
- **Platform Amber** (`warn`): missing option, not verified, weak storage; background of the "Họp được · chưa có Claude Code" (Can meet · no Claude Code yet) plate. C08: "Có thể chưa chính xác" (May be inaccurate).
- **Signal Coral** (`bad`): missing key, data error, delete buttons; background of the error plate. A muted red, not glaring in front of the client.
- **Timetable Blue** (`info`): links, informational notice icons. C08: "Đã sửa theo ngữ cảnh" (Corrected by context).

### Neutral
- **Night Concourse** (`bg`): app background, notice background, text on `warn`/`bad` plates.
- **Board** (`panel`): body of each board.
- **Top Bar** (`bar`): background of the 64px top bar.
- **Board Head** (`panel-head`): board head and board foot.
- **Field** (`field`): input fields, hover on regular buttons, inline `code` background, disabled buttons, the "checking" plate.
- **Line** (`line`): horizontal rules between board rows, rule under the "key đang dùng" (key in use) row.
- **Line Strong** (`line-strong`): borders of buttons, input fields and notices.
- **Secondary Ink** (`text-2`): row descriptions, hints, unselected tabs, neutral states.
- **Quiet Ink** (`text-3`): column headers, version line, disabled button text. The faintest text level allowed (5.7:1 on `panel`).

### Named Rules
**The Rail Rule.** Rail Green lives only on the top bar (rail, active tab, ready plate) and in focus and the caret. It does not fill buttons or board backgrounds; "ok" in the page body uses `ok`, not `rail`.

**The Four Signals Rule.** States use only `ok`, `warn`, `bad`, `info`, and `text-2` for neutral; the only exception is the ready plate on the top bar, which uses `rail`. No fifth hue for states.

## Typography

**Primary font:** Be Vietnam Pro 400/500/600/700, self-bundled (subsets vietnamese, latin-ext, latin; `font-display: block`), not loaded from the network.
**Japanese text:** the system CJK font via the fallback stack (Noto Sans JP, Hiragino Sans, Yu Gothic UI, Meiryo).
**Mono:** the `ui-monospace` stack, only for inline `code` (the Claude Code login command). Masked keys use the primary font at 600, letter-spacing 0.04em.

**Character:** One modern geometric sans family that reads Vietnamese diacritics well at small sizes and sits beside the system Japanese font. Numerals are always tabular so times, versions and the meeting clock don't jump.

### Hierarchy
- **Headline** (700, 22px, -0.015em): Settings page title.
- **Board title** (700, 20px, -0.015em): board name when the board is the whole page ("Trước khi họp" (Before the meeting)).
- **Verdict** (600, 17px, 1.4): the conclusion sentence in the board foot, 20px icon. Larger than the individual rows because it is what most needs to be read.
- **Title** (700, 15px): app name, Settings board head titles. Row names in boards use the same size at 600.
- **Body** (400, 14px, 1.5): default text, input fields. Intro paragraphs, hints and notices limited to 68ch.
- **Body-sm** (400, 13px): row descriptions, hints, board head subtitles, notice content; tabs use 500.
- **Label** (600, 13px): buttons, status labels, input labels, active tab. Large button 15px.
- **Code** (700, 12px, +0.02em): text in code chips and status plates. Uppercase only when it is a code (STT, JA); do not use this style as a kicker.
- **Caption** (600, 12px): timetable board column headers, in `text-3`.
- **Meta** (400, 12px): version line.

### Named Rules
**The Glance Ramp Rule.** UI text sizes stay within 12–22px, and the largest text in a board is the conclusion the user needs to read (verdict), not a decorative label. In C08 the sentence being spoken may exceed this scale (see Components).

## Layout

The page stretches with the window, with no width-limiting container; only long lines of text are limited to 68ch and input fields to a maximum of 520px. Horizontal page margin `clamp(20px, 3vw, 48px)`, shared by the top bar and the content; top margin 32px, bottom 48px. The Settings page has a title + intro paragraph (28px above the boards), with boards stacked vertically 20px apart. The main screen has no separate page title: the board is the page, and its name sits in the board head.

Inside a board, everything aligns to a 20px inner margin. The timetable board is a four-column grid shared by the column header row and the rows: code chip 52px, name + description `minmax(220px, 400px)`, status `1fr`, action 150px right-aligned; rows are separated by a 1px `line` rule, with 16px top and bottom padding. Button rows and input fields use flex-wrap (input fields minimum 260px).

Single breakpoint: from 1200px, the Settings board body splits into two equal columns 40px apart (left: status and actions, right: guidance); narrower windows stack vertically.

## Elevation & Depth

Completely flat. Depth comes only from tone steps: `bg` < `panel` < `bar` < `panel-head` < `field`. No `box-shadow`, no gradients, no frosted glass (backdrop-filter).

The world's only motion is the "board flip": when a state changes, the status label and the plate on the top bar reappear over 220ms from 35% opacity and 2px blur to sharp (`cubic-bezier(0.16, 1, 0.3, 1)`). Button hover changes background/border in 120ms on the same curve. All of it is off under `prefers-reduced-motion`.

### Named Rules
**The Flat Board Rule.** Boards do not float and cast no shadows. To separate layers, raise one tone step or add a 1px rule. Blur appears only fleetingly in the board-flip motion, never as a resting material.

## Shapes

Near-square corners like metal signs: boards 4px (`radius`); buttons, input fields, code chips, status plates and notices 3px (`radius-s`). Thin 1px borders; thick bars exist only on the top bar (3px rail, 6px tab bar). The only rounder exceptions are scrollbars (6px) and the speaker colour bar in C08 (2px on a 4px-tall bar).

## Components

### Buttons
- **Shape:** near-square corners (3px), 15–16px lucide icon before the text, 8px apart.
- **Primary (white sign):** `text` background, `bg` text, 600 13px, padding 10px 14px. One primary button per screen (main screen: "Bắt đầu cuộc họp" (Start meeting), large version 15px with padding 13px 20px; Settings: "Kiểm tra và lưu" (Check and save)).
- **Hover / Focus:** the primary button brightens by 6% (`filter: brightness(1.06)`); regular buttons get a `field` background. Focus is a 2px `rail` ring with a 2px offset.
- **Secondary:** transparent background, `line-strong` border, `text` text.
- **Danger:** like Secondary but with `bad` text; deleting always goes through an in-place confirmation step (a `warn` notice with two buttons), no floating dialog.
- **Disabled:** `field` background and border, `text-3` text. A blocked primary button always has a conclusion sentence beside it stating the reason (`aria-describedby`).

### Chips (code chips)
- **Style:** bold 12px chip, `text` background, `bg` text, 3px rounding, minimum width 38px (34px when lined up as a JA / EN / VI row 6px apart). Sits at the start of timetable rows, at the head of each Settings board, and as the language row in the "Trước khi họp" (Before the meeting) board head.
- **State:** no selected state; a code chip is a label, not a filter button.

### Cards / Containers (boards)
- **Corner Style:** 4px, `overflow: hidden` so the board head and board foot follow the corners.
- **Background:** body `panel`, board head and foot `panel-head`.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** no outer border; 1px `line` rule between rows.
- **Internal Padding:** board head 10px 20px (min height 48px); main board head 12px 20px (min height 60px); body 18px 20px 20px; rows 16px 20px; column header row 8px 20px; board foot 18px 20px.

### Inputs / Fields
- **Style:** `field` background, 1px `line-strong` border, 3px rounding, padding 9px 12px, 14px text; placeholder `text-2`. 13px/600 label above.
- **Focus:** the border disappears, replaced by a 2px `rail` ring tight to the field.
- **Error:** reported with a `bad` notice right below the form; the input field is not coloured red.

### Navigation
- **Top bar:** 64px high, `bar` background, 3px `rail` rail at the bottom. App name 15px/700 on the left, tabs 28px away, status plate pushed to the far right.
- **Tab (station on the line):** full bar height, 13px/500 `text-2`, 12px horizontal padding, no background. Hover only brightens the text. The active tab has `text` 600 text and a 6px `rail` bar at the bottom joining the rail, `aria-current="page"`.

### Readiness plate (top bar status plate)
Text 12px/700, icon 14px (2.5 stroke), padding 6px 11px, 3px rounding. Only the ready state is a solid plate (`rail` background, `on-rail` text). Can meet but missing Claude Code (`warn`) and missing key / data error (`bad`) are outlined plates with a 1px border in the text colour and a transparent background: the client sitting opposite may see the screen, so warnings must not be solid blocks of colour (PRODUCT.md, "discreet in front of the client"). Checking → `field` background, `text-2` text. Same conclusion content as the "Trước khi họp" (Before the meeting) board foot, shortened.

### Status label
Lucide 16px icon (2.25 stroke) + 13px/600 text, in the same tone colour (`ok` / `warn` / `bad` / `text-2`). Checking uses a loading icon. This is the common pattern for every state in the app. The Verdict version in the board foot: 17px/600, 20px icon.

### Notice
A box bordered on all four sides, 3px rounding, `bg` background, padding 11px 14px, 16px icon on the left, max 68ch. Border mixed at 40% of the tone colour (`ok` / `warn` / `bad`), icon in the tone colour; the `info` type keeps a `line-strong` border with an `info` icon.

### Two-panel screen (C08): built
- **Two panels:** on a `bg` background (12px padding), each panel has a `panel-head` panel head (code chip **JA / EN / VI**, the language name in its own script 15px/700: 日本語, English, Tiếng Việt; subtitle "Lời gốc" (Source text) / "Bản dịch" (Translation) 13px `text-2`). Sentence cells have a `panel` background, padding 12px 20px 14px, 1px `line` bottom rule.
- **Layout:** left-right (default) is one shared scroll area where each row has two cells 12px apart, so the source sentence and its translation are always level; top-bottom is two stacked panels, and scrolling one brings the other to the same sentence. The layout and font-size buttons are icon buttons (`Columns2`, `Rows2`, `AArrowDown`, `AArrowUp`) at the end of the board head; the selected button has a `field` background.
- **Font size** (remembered for next time): regular sentence / current sentence = small 14/22px, medium 16/27px, large 19/31px, extra large 22/36px. Regular sentences in `text-2`, line-height 1.55.
- **Current sentence:** the last row with a `panel-head` background, text at the "current sentence" size, 600, line-height 1.4, `text`.
- **Meta line above each sentence** (12px `text-2`): tabular meeting time in `text-3`, speaker colour bar 14×4px with 2px rounding + name (click to rename), audio source (Micro / Online), the "Có thể chưa chính xác" (May be inaccurate) label (`warn`), and a flag button for marking at the end.
- **Speaker colours:** `--spk-0..5` = #E8604C, #5B9CF0, #E3B341, #B884F0, #4CC3C9, #E87FB0, in order of appearance; used only for the bar, and the name always shows with the bar.
- **Important sentence:** filled flag + the text "Quan trọng" (Important) on a `field` background; source text / translation brighten to `text`.
- **Translation status labels** (icon + 12px text): "Dịch máy, chưa kiểm tra" (Machine translation, not checked) `text-2`; "Không dịch" (Not translated) `text-2`; "Chưa dịch" (Not yet translated) `warn`; translating: loading icon. The C19 labels ("Đã kiểm tra" (Checked) `ok`, "Đã sửa theo ngữ cảnh" (Corrected by context) `info`) follow the same pattern.
- **Provisional text** (sentence being spoken, provisional translation): italic, `text-3`.
- **"Về câu mới nhất" (Back to latest sentence):** a floating white-sign primary button in the bottom-right corner of the sentence area, shown only when the user scrolls up.
- **In-meeting label:** status plate ("Đang họp" (In meeting) on a `rail` background; "Tạm dừng" (Paused) with a `warn` border; "Gián đoạn" (Interrupted) with a `bad` border) beside the 15px/700 tabular meeting clock.
- **Handwritten notes:** one row below the two panels with a 1px `line` top rule: icon, input field stretching the full width, "Lưu ghi chú" (Save note) button; the note list is collapsed under "n ghi chú" (n notes).
- **Japanese text:** set `lang="ja"` on Japanese sentences so the browser picks the correct CJK glyphs.

### Memo screen (C12): built
- **One board filling the window height:** the board head has a **MEMO** code chip, the title "Memo cuộc họp" (Meeting memo) 20px/700 and the meeting name 15px/600 `text-2`, with the "Về trang chính" (Back to main page) button at the end; the board foot holds the buttons (Sửa memo (Edit memo) on the left; Tạo lại (Regenerate) / Tạo memo (Create memo) / Thử lại (Retry) on the right).
- **Two columns:** left (3 parts) is the memo on a `panel` background, lines max 76ch; right (2 parts, minimum 280px) is the transcript on a `bg` background with a 1px `line` left rule, each sentence in a `panel` cell (tabular time `text-3`, speaker name, source text `text-2`, translation `text`).
- **Memo:** meeting name 20px/700, the top part is a list of bold labels; each section (Tóm tắt (Summary), Quyết định (Decisions), Việc cần làm (Action items), Vấn đề còn mở (Open issues)) is a 15px/700 heading with a 1px `line` top rule.
- **Timestamps:** small button with a `line-strong` border and 12px tabular `info` text; clicking it scrolls the corresponding sentence in the right column to the centre, gives it a `field` background and focus.
- **States:** generating = `info` notice with a loading icon; error = `bad` notice + the "Tạo memo bằng ứng dụng Claude khác" (Create the memo with another Claude app) block (copy button, paste box, Dùng làm memo (Use as memo) button); regenerate = in-place confirmation in the board foot (`warn` notice + two buttons), no floating dialog.
- **Editing the memo:** a markdown input stretching across the left column; the board foot changes to Hủy (Cancel) / Lưu (Save).

### History and meeting details (C13): built
- **History:** page title + intro paragraph; the "Tìm cuộc họp" (Find meeting) board (5-field grid: keyword widest, name, client, from date, to date; filters as you type); the list board in timetable style: checkbox, name 15px/600 with an arrow + client 13px `text-2`, tabular start time and duration, a pair of language code chips, status plate (same pattern as the meeting-screen plate), "Có memo" (Has memo) `ok` / "Chưa có" (None yet) `text-2`. Gián đoạn (Interrupted) meetings get an extra row of Tiếp tục họp (Resume meeting) / Kết thúc (End) buttons. The Xóa (n) (Delete (n)) Danger button sits in the board head, confirmed in place in the board foot. Meetings that are Đang họp (In meeting) / Tạm dừng (Paused) cannot be selected.
- **Details:** reuses the meeting-screen frame: board head (status plate, name, language code chips, Bản ghi (Transcript) / Memo tab group with a `line-strong` border and the selected tab on a `field` background, Về danh sách (Back to list) button), an info strip (12px `text-3` labels, 14px values) with a Sửa thông tin (Edit info) button (in-place two-column form), the two panels in review mode (no auto-scroll, last sentence not highlighted, no "Về câu mới nhất" (Back to latest sentence) button); each sentence has a pencil button that opens the edit dialog; edited sentences carry an `info` label "Đã sửa" (Edited) (source text) / "Đã sửa tay" (Edited by hand) (translation).
- **Sentence edit dialog:** 680px dialog, two multi-line fields (Lời gốc (Source text), Bản dịch (Translation)), hint "để trống để quay về nội dung máy tạo" (leave empty to revert to the machine-generated content); editing the source text adds a "Lưu và dịch lại" (Save and retranslate) button.
- **Chromium runs with `--lang=vi`** so date pickers and number formatting follow Vietnamese (dd/mm/yyyy).

### Word export (C14): built
- The "Xuất Word" (Export Word) button (Secondary, `FileDown` icon) in the Details screen board head opens an export bar right below the board head (`panel-head` background, bottom rule): two checkboxes Memo / Bản ghi (Transcript), primary button "Chọn nơi lưu và xuất" (Choose location and export); the result is an `ok` label or a `bad` notice on its own row below. If there is no memo yet, the notice has a "Tạo memo" (Create memo) button that switches to the Memo tab; on a write error the primary button changes to "Chọn nơi khác" (Choose another location).
- .docx file: title (Title), sections "Thông tin cuộc họp" (Meeting information), "Memo", "Bản ghi" (Transcript) (Heading 2); a 4-column table Giờ / Người nói / Lời gốc / Bản dịch (Time / Speaker / Source text / Translation), table header background `DCE3EC`, important sentences in bold on `FFF4CC`, handwritten notes as italic rows on `EEF2F7`. Font Arial (Latin, Vietnamese) + Yu Gothic (East Asian; Word/LibreOffice substitute the machine's Japanese font).

### Glossary (C10): built
- Page title + intro paragraph, "Tải file mẫu" (Download template file) button on the right. Two columns: the "Bộ từ điển" (Glossary sets) board (create-set field, list of sets: name 15px/600 + term count, selected set on a `field` background) and the term board (board head: set name, Đổi tên (Rename), Xóa bộ (Delete set) as Danger; button row: Thêm thuật ngữ (Add term) as the primary button, Nhập Excel (Import Excel), Xuất Excel (Export Excel); a 4-column table with the source-language code chip before the term, pencil / trash buttons).
- The Excel import result is an `ok` notice (all rows) or `warn` (some rows failed, listing "Dòng n: lý do" (Row n: reason)); a wrong template is `bad`.
- Add / edit term dialog 640px, two-column grid; the translation field for the same language as the source is hidden. When opened from highlighted text (right-click menu "Thêm vào từ điển" (Add to glossary)) the dialog adds a set picker, with the source term and language prefilled.

### Always-on-top mini window (C11): built
- 460×210 (resizable, minimum 320×140), no OS frame, 1px `line-strong` border, by default in the bottom-right corner of the primary display.
- The window head is the drag area: `panel-head` background, 3px `rail` rail at the bottom (the same "line" as the main window's top bar), a small status plate, meeting name 13px `text-2`, `Maximize2` button "Mở lại cửa sổ lớn" (Reopen the large window).
- The 3 most recent sentences are stacked at the bottom, text at the chosen size (16 / 18 / 21 / 25px): latest sentence `text` 600, older sentences `text-2`, provisional translation italic `text-3`. Sentences in the target language show the source text.
- The "Cửa sổ nhỏ" (Mini window) button (`PictureInPicture2`, with text) in the meeting screen's board head, `aria-pressed` when on.

### Device check and recovery (C15): built
- The "Kiểm tra thiết bị" (Device check) tab replaces the temporary "Kiểm tra âm thanh (tạm)" (Audio check (temporary)) tab; the C01 WAV recording tool can still be opened via a link at the bottom of the page.
- The "Kết nối và tài khoản" (Connections and accounts) board: three rows (Internet, Key Soniox, Claude Code), name 15px/600, the result is an icon + text status label; "Kiểm tra" (Check) button in the board head.
- The "Thu thử và nhận dạng thử" (Test recording and recognition) board: choose the audio source (Segmented) and microphone, primary button "Bắt đầu thu thử" (Start test recording) / "Dừng" (Stop); a level meter per source; a recognised-text box with a `bg` background and `line` border, each sentence with a source code chip (Micro / Online), provisional sentences italic `text-3`.
- The "Có cuộc họp bị gián đoạn" (A meeting was interrupted) dialog when the app opens: dialog (`showModal`), three buttons Để sau (Later) / Kết thúc và lưu (End and save) / Tiếp tục cuộc họp (Resume meeting) (primary button, preselected).
- The button row of every dialog (placed right below the board) has padding 14px 20px 18px, a `line` top rule and a `panel-head` background.

## Do's and Don'ts

### Do:
- **Do** set every colour via `:root` variables in `src/renderer/styles.css`; new colours (speaker colours in C08) are added there before use.
- **Do** give each board a board head with a code chip (STT, AI, DB, JA, EN, VI).
- **Do** show states with a lucide icon + text in the same tone colour; translation states in C08 likewise.
- **Do** keep one white-sign primary button per screen; a blocked button always has a conclusion sentence stating the reason.
- **Do** separate layers with the tone steps `bg` → `panel` → `panel-head` → `field` and 1px rules.
- **Do** limit long lines of text to 68ch but let boards stretch with the window.

### Don't:
- **Don't** use drop shadows, gradients or frosted glass.
- **Don't** make chat bubbles with avatars or dashboards with large rounded cards; corner radius no more than 4px.
- **Don't** signal state with colour alone.
- **Don't** use a one-sided colour bar (border-left) as an accent for notices or rows; notices are bordered on all four sides. The rail and tab bar on the top bar, and the speaker colour bar (C08), are this world's own devices and are not covered by the ban.
- **Don't** apply `rail` to buttons, board backgrounds or the "ok" state in the page body.
- **Don't** use characters as icons (★, ⇄ as in the sketch); use lucide icons.
- **Don't** load fonts from the network; all fonts are bundled with the app.
