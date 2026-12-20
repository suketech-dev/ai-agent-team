# Project Context: ai-agent-team (Vibe Studio)

## Stack & Commands
- Runtime: Node.js (ESM) + TypeScript (`tsx` for dev, `tsc` for build, `vitest` for tests)
- Verify before finishing any task: `npm run check` (`typecheck` + `test`)
- Start dev server: `npm run dev`
- Clean build artifacts: `npm run clean`

## Directory Map
- `src/vibe/` — Core studio server (`server.ts`, includes `/api/vibe/files` & `/api/vibe/file`), multi-agent loop (`team-loop.ts`), tools (`tools.ts`), session store (`session-store.ts`), skills loader (`skills-loader.ts`), env loader (`env.ts`), and HTML entry (`ui.ts`)
- `src/vibe/ui/` — Split UI modules (`styles.ts`, `markup.ts`, `client-script.ts`)
- `src/vibe/ui/client/` — Feature-based browser scripts concatenated by `client-script.ts`:
  - `core.ts` — Shared state, `TOKEN`, DOM/escape helpers, toast, log, theme, tabs, collapsible sidebar
  - `pipeline.ts` — Timer and 4-stage pipeline status (`architect`, `builder`, `reviewer`, `qa`)
  - `sessions.ts` — Session history list, search, and status filters
  - `files.ts` — Project Folder Tree, extension badges, file search, code preview, and `+ Prompt` action
  - `diffs.ts` — Diff stats, unified/split renderers, file nav, and diff cards
  - `runner.ts` — SSE stream (`streamEndpoint`), accept/reject/undo/fix actions, keyboard shortcuts
  - `workspace.ts` — Workspace switcher modal and recent workspaces
  - `editor-tabs.ts` — Open-file tabs above the preview pane
  - `palette.ts` — Quick Open (⌘P) and Command Palette (⌘⇧P / F1)
  - `bottom-panel.ts` — Resizable bottom panel (Activity Log, Team Notes, Verify), ⌘J toggle
- `src/adapters/` — Repo search (`repo-search.ts`) and path security guards (`path-guard.ts`)
- `skills/` — Role-based `SKILL.md` definitions (`data`, `design`, `engineering`, `orchestrator`, `product`, `qa`)
- `tests/` — Vitest suites (`path-guard.test.ts`, `vibe-security.test.ts`, `vibe-tools.test.ts`, `vibe-ui.test.ts`)
- `docs/` — Living specs and guides (`docs/vibe-studio.md`, `docs/specs/`)

## Guardrails
1. Never commit or delete `.ai-team/` (local runtime state, SQLite DB, sessions, backups).
2. Never bypass `src/adapters/path-guard.ts` when adding file/repo tools or endpoints.
3. Keep changes small and scoped; run `npm run check` after every edit.
4. Keep UI modular: place new browser logic in the matching `src/vibe/ui/client/*.ts` file and preserve the concatenation order (`core` first) in `src/vibe/ui/client-script.ts`.
