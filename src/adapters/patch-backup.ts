import fs from "node:fs";
import path from "node:path";
import type { CodePatch } from "../contracts/handoff.js";
import { resolveSafeRepoPath } from "./path-guard.js";

export interface AppliedPatchBackupFile {
  path: string;
  action: CodePatch["action"];
  backupContent: string | null;
}

export interface PatchBackupRecord {
  runId: string;
  appliedAt: string;
  revertedAt: string | null;
  files: AppliedPatchBackupFile[];
}

export interface PatchBackupSummary {
  available: boolean;
  appliedAt: string | null;
  revertedAt: string | null;
  fileCount: number;
}

export interface PatchRevertResult {
  ok: boolean;
  revertedCount: number;
  statusCode?: number;
  error?: string;
  files: Array<{
    path: string;
    action: CodePatch["action"];
  }>;
}

function getBackupDir(repoRoot: string): string {
  return path.join(path.resolve(repoRoot), ".ai-team", "patch-backups");
}

function getBackupFilePath(repoRoot: string, runId: string): string | null {
  const safeId = runId.trim().replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!safeId || safeId === "." || safeId === "..") return null;
  const dir = getBackupDir(repoRoot);
  const full = path.resolve(dir, `${safeId}.json`);
  if (!full.startsWith(dir + path.sep)) return null;
  return full;
}

export function savePatchBackup(
  repoRoot: string,
  runId: string,
  files: AppliedPatchBackupFile[]
): PatchBackupRecord {
  const filePath = getBackupFilePath(repoRoot, runId);
  if (!filePath) {
    throw new Error("Invalid runId for patch backup");
  }
  const record: PatchBackupRecord = {
    runId,
    appliedAt: new Date().toISOString(),
    revertedAt: null,
    files,
  };
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(record, null, 2), "utf8");
  return record;
}

export function loadPatchBackup(repoRoot: string, runId: string): PatchBackupRecord | null {
  const filePath = getBackupFilePath(repoRoot, runId);
  if (!filePath || !fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as PatchBackupRecord;
    if (!parsed || !Array.isArray(parsed.files)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getPatchBackupSummary(repoRoot: string, runId: string): PatchBackupSummary {
  const record = loadPatchBackup(repoRoot, runId);
  if (!record) {
    return { available: false, appliedAt: null, revertedAt: null, fileCount: 0 };
  }
  return {
    available: record.revertedAt === null,
    appliedAt: record.appliedAt,
    revertedAt: record.revertedAt,
    fileCount: record.files.length,
  };
}

export function revertPatches(
  repoRoot: string,
  runId: string,
  extraDenyPatterns: string[] = []
): PatchRevertResult {
  const filePath = getBackupFilePath(repoRoot, runId);
  if (!filePath) {
    return { ok: false, revertedCount: 0, statusCode: 400, error: "Invalid runId", files: [] };
  }
  const record = loadPatchBackup(repoRoot, runId);
  if (!record) {
    return { ok: false, revertedCount: 0, statusCode: 404, error: "ไม่พบข้อมูลสำรอง (backup) สำหรับงานนี้", files: [] };
  }
  if (record.revertedAt) {
    return { ok: false, revertedCount: 0, statusCode: 409, error: "งานนี้ถูกย้อนกลับ (Revert) ไปแล้ว", files: [] };
  }

  const ordered = record.files.slice().reverse();
  const validated: Array<{ item: AppliedPatchBackupFile; absPath: string }> = [];
  for (const item of ordered) {
    const safe = resolveSafeRepoPath(repoRoot, item.path, extraDenyPatterns);
    if (!safe.ok) {
      return { ok: false, revertedCount: 0, statusCode: 403, error: safe.error, files: [] };
    }
    validated.push({ item, absPath: safe.absPath });
  }

  const reverted: Array<{ path: string; action: CodePatch["action"] }> = [];
  for (const { item, absPath } of validated) {
    if (item.backupContent === null) {
      if (fs.existsSync(absPath)) {
        fs.unlinkSync(absPath);
      }
    } else {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, item.backupContent, "utf8");
    }
    reverted.push({ path: item.path, action: item.action });
  }

  record.revertedAt = new Date().toISOString();
  fs.writeFileSync(filePath, JSON.stringify(record, null, 2), "utf8");

  return {
    ok: true,
    revertedCount: reverted.length,
    files: reverted,
  };
}
