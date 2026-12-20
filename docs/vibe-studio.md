# Vibe Coding Studio (v2)

Local Review-First multi-agent coding interface built inside `ai-agent-team`.
All edits stay staged in memory until you explicitly accept them.

## Quick Start

```bash
npm run build
VIBE_MODEL=gemini-3.5-flash-lite npm run vibe
```

Open `[http://127.0.0.1:4174](http://127.0.0.1:4174)` in your browser.
Use `Cmd+Enter` / `Ctrl+Enter` to run and `Esc` to cancel.

## Environment Variables

- `GEMINI_API_KEY` (required): Google AI Studio API key in `.env`
- `VIBE_MODEL` (optional): Builder model (default: `gemini-3.8-flash`)
- `VIBE_FAST_MODEL` (optional): Architect/Reviewer/QA model (default: `gemini-3.5-flash-lite`)
- `VIBE_MODE` (optional): `team` or `fast` (default: `team`)
- `VIBE_PORT` (optional): Local port (default: `4174`)

## Agent Pipeline (`src/vibe/team-loop.ts`)

1. **Architect** (read-only, fast model): inspects repo and writes concise plan.
2. **Builder** (`propose_edit` / `propose_delete`): stages full-file diffs with ESM `.js` imports.
3. **Reviewer** (read-only, parallel): audits staged diffs for bugs, types, and security.
4. **QA** (read-only, parallel): writes concise verification checklist.

Skills are loaded automatically from `skills/` via `src/vibe/skills-loader.ts`.

## Local API Endpoints (`src/vibe/server.ts`)

- `GET /` — Next.js/Geist-style Review-First UI (`src/vibe/ui.ts`)
- `GET /api/vibe/sessions` — Saved session history (`.ai-team/vibe-sessions/`)
- `POST /api/vibe/run` — SSE stream for a new multi-agent or fast run
- `POST /api/vibe/fix` — Single-turn repair diff from failing verify output
- `POST /api/vibe/accept` — Apply all or selected `paths[]` atomically with rollback, then run `typecheck` + `test`
- `POST /api/vibe/reject` — Discard staged edits
- `POST /api/vibe/undo` — Revert applied files from session backup

## Security Guarantees

- Bound strictly to `127.0.0.1`
- Per-process CSRF token (`x-vibe-token`) and `Origin` header check on `POST`
- Every read, write, and undo passes `resolveSafeRepoPath()` (`src/adapters/path-guard.ts`)
- `npm run typecheck` and `npm test` execute via `execFile` (`shell: false`, 60s timeout)
