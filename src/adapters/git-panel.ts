import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { isBinaryBuffer, isDeniedRelativePath, resolveSafeRepoPath } from "./path-guard.js";

const execFileAsync = promisify(execFile);

export interface GitFileChange {
  path: string;
  status: string;
  staged: boolean;
  untracked: boolean;
}

export interface GitStatusResult {
  isRepo: boolean;
  branch: string | null;
  files: GitFileChange[];
}

export interface GitDiffResult {
  ok: boolean;
  statusCode?: number;
  error?: string;
  path?: string;
  diff?: string;
  truncated?: boolean;
}

export interface GitCommitResult {
  ok: boolean;
  statusCode?: number;
  error?: string;
  commitHash?: string;
  summary?: string;
}

const MAX_DIFF_BYTES = 64 * 1024;

async function runGit(repoRoot: string, args: string[]): Promise<{ ok: boolean; stdout: string; stderr: string }> {
  try {
    const { stdout, stderr } = await execFileAsync("git", args, {
      cwd: repoRoot,
      timeout: 10_000,
      maxBuffer: 512 * 1024,
      windowsHide: true,
    });
    return { ok: true, stdout: stdout ?? "", stderr: stderr ?? "" };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      stdout: typeof e.stdout === "string" ? e.stdout : "",
      stderr: typeof e.stderr === "string" ? e.stderr : (e.message || "git error"),
    };
  }
}

function unquoteGitPath(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return trimmed;
}

export async function getGitStatus(repoRoot: string): Promise<GitStatusResult> {
  const res = await runGit(repoRoot, ["status", "--porcelain=v1", "-b", "-uall"]);
  if (!res.ok) {
    return { isRepo: false, branch: null, files: [] };
  }

  let branch: string | null = null;
  const files: GitFileChange[] = [];
  const lines = res.stdout.split(/\r?\n/).filter((l) => l.length > 0);

  for (const line of lines) {
    if (line.startsWith("## ")) {
      const rest = line.slice(3).trim();
      if (rest.startsWith("No commits yet on ")) {
        branch = rest.slice("No commits yet on ".length).trim();
      } else {
        branch = (rest.split("...")[0] || "").trim() || null;
      }
      continue;
    }

    if (line.length < 4) continue;
    const x = line[0] ?? " ";
    const y = line[1] ?? " ";
    let filePart = line.slice(3);
    if (filePart.includes(" -> ")) {
      filePart = filePart.split(" -> ").pop() || filePart;
    }
    const relPath = unquoteGitPath(filePart).split(path.sep).join("/");
    if (!relPath || isDeniedRelativePath(relPath)) continue;

    const untracked = x === "?" && y === "?";
    const staged = !untracked && x !== " ";
    const status = untracked ? "?" : (y !== " " ? y : x);
    files.push({ path: relPath, status, staged, untracked });
  }

  return { isRepo: true, branch, files };
}

export async function getGitDiff(repoRoot: string, relPath?: string): Promise<GitDiffResult> {
  let targetRel: string | undefined;
  let targetAbs: string | undefined;

  if (relPath && relPath.trim()) {
    const safe = resolveSafeRepoPath(repoRoot, relPath.trim());
    if (!safe.ok) {
      return { ok: false, statusCode: 403, error: safe.error };
    }
    targetRel = safe.relPosix;
    targetAbs = safe.absPath;
  }

  const args = targetRel ? ["diff", "HEAD", "--", targetRel] : ["diff", "HEAD"];
  let res = await runGit(repoRoot, args);
  if (!res.ok) {
    const fallbackArgs = targetRel ? ["diff", "--", targetRel] : ["diff"];
    res = await runGit(repoRoot, fallbackArgs);
  }

  let diffText = res.stdout || "";

  if (!diffText && targetRel && targetAbs && fs.existsSync(targetAbs)) {
    try {
      const stat = fs.lstatSync(targetAbs);
      if (stat.isFile() && stat.size <= 128 * 1024) {
        const buf = fs.readFileSync(targetAbs);
        if (!isBinaryBuffer(buf)) {
          const contentLines = buf.toString("utf8").split(/\r?\n/);
          diffText = [
            `--- /dev/null`,
            `+++ b/${targetRel}`,
            `@@ -0,0 +1,${contentLines.length} @@`,
            ...contentLines.map((l) => `+${l}`),
          ].join("\n");
        }
      }
    } catch {
      // ignore synthetic diff failure
    }
  }

  let truncated = false;
  if (Buffer.byteLength(diffText, "utf8") > MAX_DIFF_BYTES) {
    diffText = diffText.slice(0, MAX_DIFF_BYTES) + "\n... (diff ถูกตัดทอนเนื่องจากเกิน 64 KB)";
    truncated = true;
  }

  return {
    ok: true,
    path: targetRel,
    diff: diffText,
    truncated,
  };
}

export async function commitGitChanges(
  repoRoot: string,
  message: string,
  requestedFiles?: string[]
): Promise<GitCommitResult> {
  const cleanMsg = message.trim();
  if (!cleanMsg) {
    return { ok: false, statusCode: 400, error: "กรุณาระบุข้อความ Commit" };
  }

  const status = await getGitStatus(repoRoot);
  if (!status.isRepo) {
    return { ok: false, statusCode: 400, error: "โฟลเดอร์นี้ยังไม่ได้เริ่มต้น Git repository" };
  }

  let filesToStage: string[] = [];
  if (requestedFiles && requestedFiles.length > 0) {
    for (const f of requestedFiles) {
      const safe = resolveSafeRepoPath(repoRoot, f);
      if (!safe.ok) {
        return { ok: false, statusCode: 403, error: safe.error };
      }
      filesToStage.push(safe.relPosix);
    }
  } else {
    filesToStage = status.files.map((f) => f.path);
  }

  if (filesToStage.length === 0) {
    return { ok: false, statusCode: 409, error: "ไม่มีไฟล์ที่เปลี่ยนแปลงให้ Commit" };
  }

  const addRes = await runGit(repoRoot, ["add", "--", ...filesToStage]);
  if (!addRes.ok) {
    return { ok: false, statusCode: 409, error: addRes.stderr.trim() || "git add ไม่สำเร็จ" };
  }

  const commitRes = await runGit(repoRoot, ["commit", "-m", cleanMsg]);
  if (!commitRes.ok) {
    return {
      ok: false,
      statusCode: 409,
      error: (commitRes.stderr || commitRes.stdout).trim() || "git commit ไม่สำเร็จ",
    };
  }

  const hashRes = await runGit(repoRoot, ["rev-parse", "--short", "HEAD"]);
  const commitHash = hashRes.ok ? hashRes.stdout.trim() : "";
  const firstLine = (commitRes.stdout.split(/\r?\n/)[0] || "").trim();

  return {
    ok: true,
    commitHash,
    summary: firstLine || "Committed",
  };
}
