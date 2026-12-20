# ai-agent-team — Vibe Coding Studio

Local **Review-First** multi-agent coding tool powered by `@google/genai` (Gemini API).
All proposed edits are staged in memory with unified diffs and never touch disk until you accept them.

## Quick Start

```bash
npm ci
cp .env.example .env
```

Add your `GEMINI_API_KEY` in `.env`, then run:

```bash
VIBE_MODEL=gemini-3.5-flash-lite npm run dev
```

Open `http://127.0.0.1:4174`. Shortcuts: `Cmd+Enter` / `Ctrl+Enter` to run, `Esc` to cancel.

## How It Works

1. **Architect** (read-only) inspects safe project files and drafts a concise plan.
2. **Builder** (`propose_edit` / `propose_delete`) stages full-file diffs using ESM `.js` imports.
3. **Reviewer** (read-only, parallel) audits diffs for bugs, types, and security.
4. **QA** (read-only, parallel) produces a concise verification checklist.
5. **You review** the diff, accept individual files or all at once, auto-verify (`typecheck` + `test`), or **Undo**.

See [`docs/vibe-studio.md`](docs/vibe-studio.md) for API endpoints, environment variables, and security guarantees.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vibe Coding Studio at `http://127.0.0.1:4174` |
| `npm run vibe` | Alias for `npm run dev` |
| `npm run typecheck` | Type-check (`tsc --noEmit -p tsconfig.json`) |
| `npm test` | Run Vitest suite |
| `npm run build` | Compile TypeScript (`tsc -p tsconfig.json`) |

## Project Structure

```text
ai-agent-team/
├── .github/workflows/ci.yml
├── docs/vibe-studio.md
├── skills/
├── src/
│   ├── adapters/
│   │   ├── patch-backup.ts
│   │   ├── path-guard.ts
│   │   ├── repo-search.ts
│   │   └── repo-writer.ts
│   ├── contracts/handoff.ts
│   └── vibe/
│       ├── agent-loop.ts
│       ├── env.ts
│       ├── server.ts
│       ├── session-store.ts
│       ├── skills-loader.ts
│       ├── team-loop.ts
│       ├── tools.ts
│       └── ui.ts
└── tests/
    ├── repo-writer.test.ts
    ├── vibe-security.test.ts
    └── vibe-tools.test.ts
```

## Scope & Limitations

- Built for **local, single-user** development (`127.0.0.1`, CSRF token + `Origin` check, path-traversal guard).
- Not designed for public multi-user cloud hosting without adding auth, rate limiting, and a database-backed session store.
