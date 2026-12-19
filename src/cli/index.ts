#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfigs } from "../config.js";
import { GeminiFreeAdapter } from "../adapters/gemini-free.js";
import { OrchestratorEngine } from "../orchestrator/engine.js";
import { TeamStore, type RunMode } from "../store/db.js";
import { createUiServer } from "../ui/server.js";
import { startRepl } from "./repl.js";

const TOOL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function parseArgs(argv: string[]): { cmd: string; positional: string[]; flags: Record<string, string> } {
  const cmd = argv[0] ?? "chat";
  const rest = argv.slice(1);
  const positional: string[] = [];
  const flags: Record<string, string> = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i];
    if (!token) continue;
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = "true";
      }
    } else {
      positional.push(token);
    }
  }
  return { cmd, positional, flags };
}

function loadDotEnvIfExists(): void {
  const envPath = path.join(TOOL_ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!(key in process.env)) process.env[key] = val;
  }
}

async function main(): Promise<void> {
  loadDotEnvIfExists();
  const { cmd, positional, flags } = parseArgs(process.argv.slice(2));
  const { squads, models } = loadConfigs(TOOL_ROOT);
  const targetRepo = flags.repo ? path.resolve(flags.repo) : process.cwd();
  const store = new TeamStore(path.join(targetRepo, ".ai-team", "state.db"));
  const engine = new OrchestratorEngine(TOOL_ROOT, squads, models, store);
  let keepStoreOpen = false;

  try {
    switch (cmd) {
      case "chat": {
        await startRepl({ targetRepo, squads, models, store, engine });
        break;
      }
      case "run": {
        const goal = positional.join(" ").trim();
        if (!goal) {
          throw new Error('Usage: team run "<goal>" [--preset core|fullstack|data|review] [--files a.ts,b.ts] [--mode free|manual]');
        }
        const mode = (flags.mode ?? models.defaultMode) as RunMode;
        const preset = flags.preset ?? "core";
        const presetSeq = squads.presets[preset];
        if (!presetSeq) {
          throw new Error(`Unknown preset "${preset}". Available: ${Object.keys(squads.presets).join(", ")}`);
        }
        const focusFiles = flags.files ? flags.files.split(",").map((s) => s.trim()).filter(Boolean) : [];
        const initialSquad = presetSeq[0] ?? "orchestrator";
        const run = store.createRun(targetRepo, goal, mode, initialSquad, preset, focusFiles);
        console.log(`Created ${run.id} (mode=${mode}, preset=${preset}, files=${focusFiles.length})`);
        if (mode === "manual") {
          const packPath = engine.packCurrentStep(run.id);
          console.log(`Pack: ${packPath}`);
        } else {
          const adapter = new GeminiFreeAdapter({
            maxBackoffRetries: models.maxBackoffRetries,
            baseBackoffMs: models.baseBackoffMs,
          });
          await engine.runAutomatic(run.id, adapter);
          console.log(`Finished ${run.id}. Check: team status ${run.id}`);
        }
        break;
      }
      case "resume": {
        const runId = positional[0];
        if (!runId) throw new Error("Usage: team resume <runId>");

        const run = store.getRun(runId);
        if (!run) throw new Error(`Run not found: ${runId}`);
        if (run.status !== "blocked" || !run.current_squad) {
          throw new Error(
            "Only blocked runs with an active squad can be resumed"
          );
        }

        const adapter = new GeminiFreeAdapter({
          maxBackoffRetries: models.maxBackoffRetries,
          baseBackoffMs: models.baseBackoffMs,
        });
        await engine.runAutomatic(runId, adapter);
        console.log(`Resumed & finished ${runId}.`);
        break;
      }
      case "pack": {
        const runId = positional[0];
        if (!runId) throw new Error("Usage: team pack <runId>");
        const packPath = engine.packCurrentStep(runId);
        console.log(`Pack written: ${packPath}`);
        break;
      }
      case "import": {
        const runId = positional[0];
        const file = flags.file;
        if (!runId || !file) throw new Error("Usage: team import <runId> --file <response.json>");
        const raw = fs.readFileSync(path.resolve(file), "utf8");
        const handoff = engine.importManualResponse(runId, raw);
        console.log(`Imported ${handoff.squad} -> status=${handoff.status}, next=${handoff.nextSquad}`);
        if (handoff.nextSquad !== "done" && handoff.nextSquad !== "human" && handoff.status !== "awaiting_approval") {
          const nextPack = engine.packCurrentStep(runId);
          console.log(`Next pack: ${nextPack}`);
        }
        break;
      }
      case "status": {
        const runId = positional[0] ?? store.listRuns(1)[0]?.id;
        if (!runId) {
          console.log("No runs found.");
          break;
        }
        const summary = store.getRunSummary(runId);
        if (!summary) throw new Error(`Run not found: ${runId}`);
        console.log(JSON.stringify(summary, null, 2));
        break;
      }
      case "approve": {
        const runId = positional[0];
        const decision = flags.decision as "approved" | "rejected" | undefined;
        if (!runId || (decision !== "approved" && decision !== "rejected")) {
          throw new Error("Usage: team approve <runId> --decision <approved|rejected> [--note text]");
        }
        const ok = store.decideApproval(runId, decision, flags.note);
        console.log(ok ? `Approval updated: ${decision}` : "No pending approval found for this run.");
        break;
      }
      case "ui": {
        const port = Number(flags.port ?? "4173");
        keepStoreOpen = true;
        const server = createUiServer(store, targetRepo, { engine, squads, models });
        server.listen(port, "127.0.0.1", () => {
          console.log(`AI Agent Team Control Plane running at http://127.0.0.1:${port}`);
          console.log(`Target repo: ${targetRepo} (Press Ctrl+C to stop)`);
        });
        const shutdown = () => {
          server.close(() => {
            store.close();
            process.exit(0);
          });
        };
        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
        break;
      }
      case "history": {
        const limit = Number(flags.limit ?? "20");
        console.table(
          store.listRuns(limit).map((r) => ({
            id: r.id,
            preset: r.preset,
            mode: r.mode,
            status: r.status,
            squad: r.current_squad,
            goal: r.goal,
          }))
        );
        break;
      }
      default:
        console.log("Commands: team (interactive chat) | run | resume | pack | import | status | approve | history | ui");
    }
  } finally {
    if (!keepStoreOpen) store.close();
  }
}

main().catch((err) => {
  console.error("ERROR:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
