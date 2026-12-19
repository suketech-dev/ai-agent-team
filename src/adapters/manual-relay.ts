import fs from "node:fs";
import path from "node:path";
import type { SquadId } from "../contracts/handoff.js";

export function writeManualPack(params: {
  outDir: string;
  runId: string;
  squad: SquadId;
  targetRepo: string;
  systemInstruction: string;
  prompt: string;
}): string {
  fs.mkdirSync(params.outDir, { recursive: true });
  const packPath = path.join(params.outDir, `pack-${params.squad}.md`);
  const content = [
    `# Manual Relay Pack — ${params.runId} / Squad: ${params.squad}`,
    "",
    "Paste the sections below into **Google AI Pro**, save the JSON reply, then run:",
    `\`npm run dev -- import ${params.runId} --file response.json --repo "${params.targetRepo}"\``,
    "",
    "## System Instruction",
    params.systemInstruction,
    "",
    "## Prompt",
    params.prompt,
    "",
    "## Required JSON Output Keys",
    '`schemaVersion` ("1"), `taskId`, `squad`, `status`, `summary`, `artifacts` ([{path, kind}]), `assumptions`, `blockers`, `nextSquad`',
    "",
  ].join("\n");
  fs.writeFileSync(packPath, content, "utf8");
  return packPath;
}
