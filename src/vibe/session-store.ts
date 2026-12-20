import fs from "node:fs";
import path from "node:path";
import type { StagedEdit } from "./tools.js";

export interface SessionRecord {
  id: string;
  prompt: string;
  mode: "team" | "fast";
  createdAt: string;
  status: "pending" | "partial" | "applied" | "rejected" | "reverted";
  appliedPaths: string[];
  edits: StagedEdit[];
}

function sessionsDir(repoRoot: string): string {
  return path.join(repoRoot, ".ai-team", "vibe-sessions");
}

function sessionFile(repoRoot: string, id: string): string {
  const safeId = id.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) throw new Error("Invalid session id");
  return path.join(sessionsDir(repoRoot), `${safeId}.json`);
}

export function saveSession(repoRoot: string, record: SessionRecord): void {
  const dir = sessionsDir(repoRoot);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(sessionFile(repoRoot, record.id), JSON.stringify(record, null, 2), "utf8");
}

export function loadSession(repoRoot: string, id: string): SessionRecord | null {
  if (!id || !id.replace(/[^a-zA-Z0-9_-]/g, "")) return null;
  const file = sessionFile(repoRoot, id);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as SessionRecord;
  } catch {
    return null;
  }
}

export function listSessions(repoRoot: string, limit = 20): Array<Omit<SessionRecord, "edits"> & { fileCount: number }> {
  const dir = sessionsDir(repoRoot);
  if (!fs.existsSync(dir)) return [];
  const items: Array<Omit<SessionRecord, "edits"> & { fileCount: number }> = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    try {
      const rec = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as SessionRecord;
      items.push({
        id: rec.id,
        prompt: rec.prompt,
        mode: rec.mode,
        createdAt: rec.createdAt,
        status: rec.status,
        appliedPaths: rec.appliedPaths ?? [],
        fileCount: rec.edits?.length ?? 0,
      });
    } catch {
      continue;
    }
  }
  return items
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, limit);
}
