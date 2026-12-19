import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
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
  const relative = path.relative(dir, full);

  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    return null;
  }

  return full;
}

/**
 * Write to a unique temporary file, then atomically rename it.
 * The temporary file is created in the same directory to keep rename
 * on the same filesystem.
 */
function writeAtomicFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tempPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${randomUUID()}.tmp`
  );

  let fd: number | undefined;

  try {
    fd = fs.openSync(tempPath, "wx", 0o600);
    fs.writeFileSync(fd, content, "utf8");
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = undefined;

    fs.renameSync(tempPath, filePath);

    // Best-effort directory sync for rename durability.
    try {
      const dirFd = fs.openSync(dir, "r");
      try {
        fs.fsyncSync(dirFd);
      } finally {
        fs.closeSync(dirFd);
      }
    } catch {
      // Directory fsync is not supported on every platform.
    }
  } catch (error) {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Preserve the original error.
      }
    }

    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // Preserve the original error.
    }

    throw error;
  }
}

function writeRecord(filePath: string, record: PatchBackupRecord): void {
  writeAtomicFile(filePath, JSON.stringify(record, null, 2));
}

function sameBackupFiles(
  actual: AppliedPatchBackupFile[],
  expected: AppliedPatchBackupFile[]
): boolean {
  return (
    actual.length === expected.length &&
    actual.every((item, index) => {
      const expectedItem = expected[index];
      return (
        expectedItem !== undefined &&
        item.path === expectedItem.path &&
        item.action === expectedItem.action &&
        item.backupContent === expectedItem.backupContent
      );
    })
  );
}

function readCurrentState(absPath: string): string | null {
  return fs.existsSync(absPath) ? fs.readFileSync(absPath, "utf8") : null;
}

function restoreFile(absPath: string, content: string | null): void {
  if (content === null) {
    if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
    return;
  }

  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  writeAtomicFile(absPath, content);
}

function verifyFile(absPath: string, expected: string | null): boolean {
  if (expected === null) return !fs.existsSync(absPath);

  return (
    fs.existsSync(absPath) &&
    fs.statSync(absPath).isFile() &&
    fs.readFileSync(absPath, "utf8") === expected
  );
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

  if (fs.existsSync(filePath)) {
    throw new Error(`Patch backup already exists for runId: ${runId}`);
  }

  const record: PatchBackupRecord = {
    runId,
    appliedAt: new Date().toISOString(),
    revertedAt: null,
    files,
  };

  writeRecord(filePath, record);

  const saved = loadPatchBackup(repoRoot, runId);
  if (
    !saved ||
    saved.runId !== record.runId ||
    saved.appliedAt !== record.appliedAt ||
    saved.revertedAt !== null ||
    !sameBackupFiles(saved.files, record.files)
  ) {
    throw new Error("Patch backup verification failed");
  }

  return saved;
}

export function loadPatchBackup(
  repoRoot: string,
  runId: string
): PatchBackupRecord | null {
  const filePath = getBackupFilePath(repoRoot, runId);
  if (!filePath || !fs.existsSync(filePath)) return null;

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));

    if (
      !parsed ||
      typeof parsed !== "object" ||
      !("runId" in parsed) ||
      !("appliedAt" in parsed) ||
      !("revertedAt" in parsed) ||
      !("files" in parsed) ||
      typeof parsed.runId !== "string" ||
      typeof parsed.appliedAt !== "string" ||
      !(typeof parsed.revertedAt === "string" || parsed.revertedAt === null) ||
      !Array.isArray(parsed.files)
    ) {
      return null;
    }

    for (const item of parsed.files) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.path !== "string" ||
        !["create", "update", "delete"].includes(item.action) ||
        !(typeof item.backupContent === "string" || item.backupContent === null)
      ) {
        return null;
      }
    }

    return parsed as PatchBackupRecord;
  } catch {
    return null;
  }
}

export function getPatchBackupSummary(
  repoRoot: string,
  runId: string
): PatchBackupSummary {
  const record = loadPatchBackup(repoRoot, runId);

  if (!record) {
    return {
      available: false,
      appliedAt: null,
      revertedAt: null,
      fileCount: 0,
    };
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
    return {
      ok: false,
      revertedCount: 0,
      statusCode: 400,
      error: "Invalid runId",
      files: [],
    };
  }

  const record = loadPatchBackup(repoRoot, runId);

  if (!record) {
    return {
      ok: false,
      revertedCount: 0,
      statusCode: 404,
      error: "ไม่พบข้อมูลสำรอง (backup) สำหรับงานนี้",
      files: [],
    };
  }

  if (record.revertedAt !== null) {
    return {
      ok: false,
      revertedCount: 0,
      statusCode: 409,
      error: "งานนี้ถูกย้อนกลับ (Revert) ไปแล้ว",
      files: [],
    };
  }

  const ordered = record.files.slice().reverse();
  const validated: Array<{
    item: AppliedPatchBackupFile;
    absPath: string;
  }> = [];

  const seenPaths = new Set<string>();

  for (const item of ordered) {
    const safe = resolveSafeRepoPath(repoRoot, item.path, extraDenyPatterns);

    if (!safe.ok) {
      return {
        ok: false,
        revertedCount: 0,
        statusCode: 403,
        error: safe.error,
        files: [],
      };
    }

    if (seenPaths.has(safe.absPath)) {
      return {
        ok: false,
        revertedCount: 0,
        statusCode: 400,
        error: `Duplicate backup path: ${item.path}`,
        files: [],
      };
    }

    seenPaths.add(safe.absPath);
    validated.push({ item, absPath: safe.absPath });
  }

  // Capture the current state of every target before changing any file.
  const originalStates = new Map<string, string | null>();

  try {
    for (const entry of validated) {
      originalStates.set(entry.absPath, readCurrentState(entry.absPath));
    }
  } catch (error) {
    return {
      ok: false,
      revertedCount: 0,
      statusCode: 500,
      error: `Unable to capture pre-revert state: ${String(error)}`,
      files: [],
    };
  }

  const attempted: typeof validated = [];

  try {
    for (const entry of validated) {
      // Include the current entry before writing, because a write itself
      // may fail after partially changing the target.
      attempted.push(entry);
      restoreFile(entry.absPath, entry.item.backupContent);
    }

    // Verify every target before marking the backup as reverted.
    for (const entry of validated) {
      if (!verifyFile(entry.absPath, entry.item.backupContent)) {
        throw new Error(`Restore verification failed: ${entry.item.path}`);
      }
    }

    record.revertedAt = new Date().toISOString();
    writeRecord(filePath, record);

    const persisted = loadPatchBackup(repoRoot, runId);
    if (
      !persisted ||
      persisted.runId !== record.runId ||
      persisted.appliedAt !== record.appliedAt ||
      !persisted.revertedAt ||
      !sameBackupFiles(persisted.files, record.files)
    ) {
      throw new Error("Revert metadata verification failed");
    }

    return {
      ok: true,
      revertedCount: validated.length,
      files: validated.map(({ item }) => ({
        path: item.path,
        action: item.action,
      })),
    };
  } catch (error) {
    const compensationErrors: string[] = [];

    // Restore the pre-revert state in reverse order.
    for (const entry of attempted.slice().reverse()) {
      try {
        if (!originalStates.has(entry.absPath)) {
          throw new Error("Missing captured pre-revert state");
        }
        const original = originalStates.get(entry.absPath)!;
        restoreFile(entry.absPath, original);

        if (!verifyFile(entry.absPath, original)) {
          throw new Error("Compensation verification failed");
        }
      } catch (compensationError) {
        compensationErrors.push(
          `${entry.item.path}: ${String(compensationError)}`
        );
      }
    }

    // Restore the original backup metadata after filesystem compensation.
    // A failed metadata write or verification must be reported explicitly.
    try {
      record.revertedAt = null;
      writeRecord(filePath, record);

      const persisted = loadPatchBackup(repoRoot, runId);
      if (
        !persisted ||
        persisted.runId !== runId ||
        persisted.revertedAt !== null ||
        !sameBackupFiles(persisted.files, record.files)
      ) {
        throw new Error("Backup metadata compensation verification failed");
      }
    } catch (metadataError) {
      compensationErrors.push(
        `backup metadata: ${String(metadataError)}`
      );
    }

    const compensationStatus =
      compensationErrors.length === 0
        ? "Pre-revert filesystem and metadata restored and verified."
        : `COMPENSATION FAILED: ${compensationErrors.join("; ")}`;

    return {
      ok: false,
      revertedCount: 0,
      statusCode: 500,
      error: `Revert failed: ${String(error)}. ${compensationStatus}`,
      files: [],
    };
  }
}
