# Project Context: ai-agent-team (Vibe Studio)

## Stack & Commands
- Runtime: Node.js (ESM) + TypeScript (`tsx` for dev, `tsc` for build, `vitest` for tests)
- Verify before finishing any task: `npm run check` (`typecheck` + `test`)
- Start dev server: `npm run dev`

## Directory Map
- `src/vibe/` — Core studio server, team loop, tools, session store, skills loader, and `ui.ts`
- `src/vibe/ui/` — Split UI modules (`styles.ts`, `markup.ts`, `client-script.ts`)
- `src/adapters/` — Repo search and path security guards
- `skills/` — Role-based `SKILL.md` definitions (`data`, `design`, `engineering`, `orchestrator`, `product`, `qa`)
- `tests/` — Vitest suites (`path-guard`, `vibe-security`, `vibe-tools`)
- `docs/` — Living specs and guides (`docs/vibe-studio.md`, `docs/specs/`)

## Guardrails
1. Never commit or delete `.ai-team/` (local runtime state, SQLite DB, sessions, backups).
2. Never bypass `src/adapters/path-guard.ts` when adding file/repo tools.
3. Keep changes small and scoped; run `npm run check` after every edit.
4. Keep `src/vibe/ui.ts` and `src/vibe/server.ts` modular—extract helpers if a file grows beyond ~300 lines.
