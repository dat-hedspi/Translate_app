# Translate_app — instructions for AI when coding

Desktop app (Electron + TypeScript + React) that translates meetings in real time between Vietnamese / English / Japanese, shows 2 panels, saves history and creates memos.

## Read before working

- `docs/srs.md`: requirements. Every FR/NFR has an ID; code and tests record the corresponding ID in comments/test names (e.g. `it("FR-MEET-004: ...")`).
- `docs/architecture.md`: ADR-001..008, modules, schema. Do not change architectural decisions on your own; if a change is unavoidable, update the ADR and tell the user.
- `docs/implementation-plan.md`: do **exactly one chunk** at a time, strictly within that chunk's scope.
- `docs/use-cases.md`: main / alternative / exception flows, used to write E2E tests.

## Rules

- TypeScript strict, no `any` unless there is a clearly stated reason.
- The UI is 100% Vietnamese, with strings in `src/renderer/i18n/vi.json`.
- Build the UI with the impeccable skill (`.github/skills/impeccable/SKILL.md`): read and follow it before coding any screen. The first time (C05), create `PRODUCT.md` + `DESIGN.md`; later screens follow those two files exactly. Details: section 2 of `docs/implementation-plan.md`.
- API keys, the database and all network calls live only in the main process. The renderer only calls through `src/shared/ipc-contract.ts`.
- Do not write meeting content or API keys to logs.
- Every external provider (STT, translation, Claude Code) goes through an interface (`SttProvider`, `Translator`, `ClaudeCodeRunner`, `MemoGenerator`) and has a Fake version. Unit/E2E tests use only Fakes: no real API calls, no cost.
- The app **does not use the Claude API**. Speech recognition and real-time translation are done by Soniox in the same stream (ADR-003, ADR-004); context checks of translations and memos call the Claude Code CLI already logged in on the machine, only through `ClaudeCodeRunner` (ADR-004).
- `ClaudeCodeRunner` runs in an empty temporary directory, does not let Claude use tools, only exchanges text/JSON, has a timeout, and validates the schema with zod. The app does not read or store the Claude plan's token.
- Claude Code command-line flags are taken from the current documentation, not written from memory.
- A translation Claude finds unreasonable must be replaced immediately in the translation cell (two-panel screen, mini window, DB); never overwrite a translation the user has edited by hand.
- Write tests first, following the chunk's `AT-Cxx` criteria. A chunk is done when `npm run typecheck && npm run lint && npm test` is clean.
- At the end of a chunk: summarise the FRs met and what the user needs to test manually (especially audio on Windows/macOS), then commit with the message `Cxx: <description>`.
- Sample audio and real meeting data are never committed to git.
