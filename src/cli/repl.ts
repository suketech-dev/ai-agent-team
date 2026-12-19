import readline from "node:readline/promises";
import path from "node:path";
import type { ModelsConfig, SquadsConfig } from "../config.js";
import { GeminiFreeAdapter } from "../adapters/gemini-free.js";
import { readSelectedFiles } from "../adapters/repo-reader.js";
import type { OrchestratorEngine } from "../orchestrator/engine.js";
import type { RunMode, TeamStore } from "../store/db.js";

const C = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  orange: "\x1b[38;5;208m",
  purple: "\x1b[38;5;135m",
  cyan: "\x1b[36m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  red: "\x1b[31m",
};

export type SlashAction =
  | { type: "help" }
  | { type: "exit" }
  | { type: "clear" }
  | { type: "status" }
  | { type: "history" }
  | { type: "preset"; value: string }
  | { type: "mode"; value: string }
  | { type: "files"; raw: string }
  | { type: "approve"; decision: "approved" | "rejected"; note?: string }
  | { type: "unknown"; cmd: string }
  | { type: "prompt"; text: string };

export function parseSlashCommand(line: string): SlashAction {
  const trimmed = line.trim();
  if (!trimmed.startsWith("/")) return { type: "prompt", text: trimmed };
  const [rawCmd = "", ...rest] = trimmed.split(/\s+/);
  const cmd = rawCmd.toLowerCase();
  const arg = rest.join(" ").trim();
  switch (cmd) {
    case "/help":
    case "/h":
      return { type: "help" };
    case "/exit":
    case "/quit":
    case "/q":
      return { type: "exit" };
    case "/clear":
      return { type: "clear" };
    case "/status":
      return { type: "status" };
    case "/history":
      return { type: "history" };
    case "/preset":
      return { type: "preset", value: arg };
    case "/mode":
      return { type: "mode", value: arg };
    case "/files":
      return { type: "files", raw: arg };
    case "/approve":
      return { type: "approve", decision: "approved", note: arg || undefined };
    case "/reject":
      return { type: "approve", decision: "rejected", note: arg || undefined };
    default:
      return { type: "unknown", cmd };
  }
}

function printBanner(repoName: string, mode: RunMode, preset: string, files: string[]): void {
  console.log("");
  console.log(`${C.orange}${C.bold}╭─ AI Agent Team CLI${C.reset} ${C.dim}(Codex / Claude Code Mode)${C.reset}`);
  console.log(
    `${C.orange}│${C.reset}  repo: ${C.cyan}${repoName}${C.reset}  ·  preset: ${C.purple}${preset}${C.reset}  ·  mode: ${C.green}${mode}${C.reset}  ·  files: ${files.length}`
  );
  console.log(`${C.orange}╰─${C.reset} ${C.dim}พิมพ์คำสั่งงานได้เลย หรือใช้ /help, /preset, /files, /mode, /status, /exit${C.reset}`);
  console.log("");
}

function printHelp(presets: string[]): void {
  console.log(`
${C.bold}Slash Commands:${C.reset}
  ${C.cyan}/preset <name>${C.reset}      สลับชุด Squad (${presets.join(" | ")})
  ${C.cyan}/files <a,b|clear>${C.reset}  แนบไฟล์โค้ดจริงเข้าบริบท (ผ่าน secret denylist)
  ${C.cyan}/mode <free|manual>${C.reset} สลับโหมด \$0 Free API / Google AI Pro Manual Relay
  ${C.cyan}/status${C.reset}             ดูสรุป Run ล่าสุด
  ${C.cyan}/history${C.reset}            ดูประวัติ 10 รอบล่าสุด
  ${C.cyan}/approve [note]${C.reset}     อนุมัติ HITL Gate ที่ค้างอยู่
  ${C.cyan}/reject [note]${C.reset}      ปฏิเสธ HITL Gate ที่ค้างอยู่
  ${C.cyan}/clear${C.reset}              ล้างหน้าจอ Terminal
  ${C.cyan}/exit${C.reset}               ออกจากโหมดโต้ตอบ
`);
}

function printRunDigest(store: TeamStore, runId: string): void {
  const detail = store.getRunDetail(runId);
  if (!detail) return;
  console.log("");
  console.log(`${C.bold}── Result: ${detail.run.id} (${detail.run.status}) ──${C.reset}`);
  for (const step of detail.steps) {
    const color = step.status === "completed" ? C.green : step.status === "awaiting_approval" ? C.yellow : C.red;
    console.log(
      `  ${color}● ${step.squad.toUpperCase()}${C.reset} ${C.dim}(${step.model}, ${step.duration_ms}ms, ${step.input_tokens}/${step.output_tokens} tok)${C.reset}`
    );
    console.log(`    ${step.handoff.summary}`);
    if (step.handoff.blockers.length > 0) {
      console.log(`    ${C.yellow}blockers:${C.reset} ${step.handoff.blockers.join(" | ")}`);
    }
  }
  console.log(
    `${C.dim}Tokens: ${detail.totalInputTokens} in / ${detail.totalOutputTokens} out · Artifacts: ${detail.artifactCount}${C.reset}`
  );
  if (detail.pendingApprovals > 0) {
    console.log(`${C.yellow}${C.bold}⚠ Pending HITL Approval:${C.reset} พิมพ์ ${C.cyan}/approve${C.reset} หรือ ${C.cyan}/reject${C.reset}`);
  }
  console.log("");
}

export async function startRepl(params: {
  targetRepo: string;
  squads: SquadsConfig;
  models: ModelsConfig;
  store: TeamStore;
  engine: OrchestratorEngine;
}): Promise<void> {
  const repoName = path.basename(params.targetRepo);
  let mode: RunMode = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "your_free_tier_api_key_here" ? "free" : "manual";
  let preset = "core";
  let focusFiles: string[] = [];
  let lastRunId: string | null = params.store.listRuns(1)[0]?.id ?? null;

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  printBanner(repoName, mode, preset, focusFiles);

  try {
    while (true) {
      const promptLabel = `${C.orange}❯${C.reset} ${C.dim}[${preset}|${mode}]${C.reset} `;
      let line: string;
      try {
        line = await rl.question(promptLabel);
      } catch {
        break;
      }

      const trimmed = line.trim();
      if (!trimmed) continue;

      const action = parseSlashCommand(trimmed);
      if (action.type === "exit") {
        console.log(`${C.dim}Bye!${C.reset}`);
        break;
      }
      if (action.type === "help") {
        printHelp(Object.keys(params.squads.presets));
        continue;
      }
      if (action.type === "clear") {
        console.clear();
        printBanner(repoName, mode, preset, focusFiles);
        continue;
      }
      if (action.type === "preset") {
        if (!action.value || !params.squads.presets[action.value]) {
          console.log(`${C.yellow}Available presets:${C.reset} ${Object.keys(params.squads.presets).join(", ")}`);
        } else {
          preset = action.value;
          console.log(`${C.green}✓ Preset -> ${preset}${C.reset} (${params.squads.presets[preset]?.join(" → ")})`);
        }
        continue;
      }
      if (action.type === "mode") {
        if (action.value !== "free" && action.value !== "manual") {
          console.log(`${C.yellow}Usage:${C.reset} /mode free | /mode manual`);
        } else {
          mode = action.value;
          console.log(`${C.green}✓ Mode -> ${mode}${C.reset}`);
        }
        continue;
      }
      if (action.type === "files") {
        if (!action.raw || action.raw === "clear") {
          focusFiles = [];
          console.log(`${C.green}✓ Cleared focus files.${C.reset}`);
        } else {
          const reqPaths = action.raw.split(",").map((s) => s.trim()).filter(Boolean);
          const check = readSelectedFiles(params.targetRepo, reqPaths, params.squads.security);
          focusFiles = check.included.map((f) => f.relativePath);
          console.log(`${C.green}✓ Attached (${focusFiles.length}):${C.reset} ${focusFiles.join(", ") || "(none)"}`);
          if (check.skipped.length > 0) {
            console.log(
              `${C.yellow}Skipped:${C.reset} ${check.skipped.map((s) => `${s.path} (${s.reason})`).join(", ")}`
            );
          }
        }
        continue;
      }
      if (action.type === "status") {
        if (!lastRunId) {
          console.log(`${C.dim}ยังไม่มี Run ในโปรเจกต์นี้${C.reset}`);
        } else {
          printRunDigest(params.store, lastRunId);
        }
        continue;
      }
      if (action.type === "history") {
        console.table(
          params.store.listRuns(10).map((r) => ({
            id: r.id,
            preset: r.preset,
            mode: r.mode,
            status: r.status,
            goal: r.goal,
          }))
        );
        continue;
      }
      if (action.type === "approve") {
        if (!lastRunId) {
          console.log(`${C.dim}ไม่มี Run ที่ค้างอนุมัติ${C.reset}`);
        } else {
          const ok = params.store.decideApproval(lastRunId, action.decision, action.note);
          console.log(ok ? `${C.green}✓ ${lastRunId} -> ${action.decision}${C.reset}` : `${C.yellow}ไม่มี pending approval ใน ${lastRunId}${C.reset}`);
        }
        continue;
      }
      if (action.type === "unknown") {
        console.log(`${C.red}Unknown command:${C.reset} ${action.cmd} (พิมพ์ /help)`);
        continue;
      }

      // Execute user prompt across active preset squads
      const presetSeq = params.squads.presets[preset] ?? ["orchestrator"];
      const initialSquad = presetSeq[0] ?? "orchestrator";
      const run = params.store.createRun(params.targetRepo, action.text, mode, initialSquad, preset, focusFiles);
      lastRunId = run.id;
      console.log(`${C.dim}Starting ${run.id} (${presetSeq.join(" → ")})...${C.reset}`);

      try {
        if (mode === "manual") {
          const packPath = params.engine.packCurrentStep(run.id);
          console.log(`${C.cyan}Manual Pack:${C.reset} ${packPath}`);
          console.log(`${C.dim}วางใน Google AI Pro แล้วรัน: team import ${run.id} --file response.json${C.reset}`);
        } else {
          const adapter = new GeminiFreeAdapter({
            maxBackoffRetries: params.models.maxBackoffRetries,
            baseBackoffMs: params.models.baseBackoffMs,
          });
          await params.engine.runAutomatic(run.id, adapter);
          printRunDigest(params.store, run.id);
        }
      } catch (err) {
        console.log(`${C.red}Error:${C.reset} ${err instanceof Error ? err.message : String(err)}`);
        console.log(`${C.dim}คุณสามารถรันต่อได้ด้วย: team resume ${run.id}${C.reset}`);
      }
    }
  } finally {
    rl.close();
  }
}
