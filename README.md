# ai-agent-team

Local TypeScript AI agent orchestrator and Cursor-style Studio IDE with human-approved patching, autonomous QA gating, and automatic rollback.

## Status

- **Checkpoint:** `d04ce93` (`main`)
- **Runtime:** Node.js `22.20.0` (uses built-in `node:sqlite`, currently experimental in Node 22)
- **Verification:** `npm run typecheck`, `npm run build`, and `npm test` (`48/48` tests passing via Vitest `5.1.2`)
- **Security audit:** `0` vulnerabilities (`npm audit` and `npm audit --omit=dev`)

## Features

- **CLI Orchestrator & REPL:** `src/cli/index.ts` and `src/cli/repl.ts` (`team` bin -> `./dist/cli/index.js`) with hybrid Gemini adapters (`gemini-free.ts`, `manual-relay.ts`)
- **Web App Studio IDE (`src/ui/`):**
  - Resizable split panes, syntax highlighting, and IDE status bar
  - File Explorer CRUD and workspace switcher
  - `Cmd+K` inline edit bar and `Cmd+L` select-to-edit
  - Global search and `@` mention context attachment
  - Source Control Git panel (status, per-file diff preview, safe commit with denylist guards)
  - Allowlisted verify terminal drawer with operation lock and request-size guards
- **Autonomous QA Gate & Rollback (`src/adapters/qa-runner.ts`, `patch-backup.ts`):**
  - Human approval before applying patches, with automatic backups
  - Sequential QA pipeline: `typecheck` -> `test` -> `build` (stops on first failure/timeout)
  - Persists QA results in SQLite and automatically rolls back on failure
  - Shared operation lock and project switching protection
- **Path & Repo Safety:** `src/adapters/path-guard.ts`, `repo-reader.ts`, `repo-search.ts`, `repo-writer.ts`, and `command-runner.ts`
- **Desktop Launcher (macOS):** Native `.app` installer script under `scripts/` (macOS only; Windows/Linux installers are not included yet)

## Requirements

- **Node.js:** `22.20.0` (or Node `22.12+` for Vitest `5.1.2` and `node:sqlite`)
- **npm:** `10.9.3+`
- **Git:** required for Source Control panel features

## Quick Start

```bash
git clone https://github.com/suketech-dev/ai-agent-team.git
cd ai-agent-team
npm ci
cp .env.example .env
```

Fill in the required values in `.env` based on `.env.example`, then build and run:

```bash
npm run build
npm run dev
```

After building, the compiled CLI entrypoint is `./dist/cli/index.js` (`team` binary).

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Run CLI via `tsx src/cli/index.ts` |
| `npm run build` | Compile TypeScript with `tsc -p tsconfig.json` |
| `npm run typecheck` | Type-check without emitting (`tsc --noEmit -p tsconfig.json`) |
| `npm test` | Run test suite with `vitest run` |

## Project Structure

```text
ai-agent-team/
├── config/          # Configuration files
├── docs/            # Project documentation
├── scripts/         # Utility and macOS .app installer scripts
├── skills/          # Agent skill definitions
├── src/
│   ├── adapters/    # Gemini, manual relay, repo I/O, search, git, path guard, QA, backup
│   ├── cli/         # CLI entrypoint and interactive REPL
│   ├── contracts/   # Shared schemas and contracts
│   ├── orchestrator/# Agent execution engine
│   ├── store/       # Persistence layer (SQLite)
│   ├── ui/          # HTTP server, Studio HTML/CSS/client, workspace manager
│   ├── utils/       # Shared utilities
│   └── config.ts    # Runtime configuration loader
├── tests/           # 6 Vitest test suites (48 tests)
├── .env.example
├── package.json
└── tsconfig.json
```

## Key Dependencies

- **Runtime:** `@google/genai` (`^2.0.0`), `yaml` (`^2.7.0`), `zod` (`^4.6.7`)
- **Dev:** `typescript` (`^5.7.2`), `tsx` (`^4.19.2`), `vitest` (`5.1.2`), `vite` (`6.4.6`), `@types/node` (`^22.15.0`)

## Notes & Limitations

- Designed for **local, single-user** workflows rather than public multi-user hosting.
- Uses Node's built-in `node:sqlite`, which emits `ExperimentalWarning: SQLite is an experimental feature` on Node `22.20.0`.
- `vitest` (`5.1.2`) and `vite` (`6.4.6`) are pinned exactly in `devDependencies` to avoid known security advisories and npm peer-dependency resolution issues.
