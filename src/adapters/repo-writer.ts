import fs from "node:fs";
import path from "node:path";
import type { CodePatch } from "../contracts/handoff.js";

export const DEFAULT_MAX_WRITE_BYTES = 262_144;
export const DEFAULT_MAX_PATCHES = 20;

const DEFAULT_DENY_PATTERNS = [
  ".env",
  ".env.*",
  "*.pem",
  "*.key",
  "credentials*",
  "secrets*",
  "node_modules/",
  ".git/",
  "dist/",
  "build/",
  ".ai-team/",
  "*.db",
  "*.db-shm",
  "*.db-wal",
];

export interface PatchWriterOptions {
  denyPatterns?: string[];
  maxWriteBytes?: number;
  maxPatches?: number;
}

export interface PatchPreviewItem {
  path: string;
  action: CodePatch["action"];
  reason: string;
  ok: boolean;
  error?: string;
  diff: string;
  nextContent: string | null;
  backupContent: string | null;
}

export interface PatchPreviewResult {
  ok: boolean;
  items: PatchPreviewItem[];
}

export interface PatchApplyResult {
  ok: boolean;
  appliedCount: number;
  error?: string;
  files: Array<{
    path: string;
    action: CodePatch["action"];
    backupContent: string | null;
  }>;
}

function normalizeOptions(input?: string[] | PatchWriterOptions): Required<PatchWriterOptions> {
  if (Array.isArray(input)) {
    return {
      denyPatterns: input,
      maxWriteBytes: DEFAULT_MAX_WRITE_BYTES,
      maxPatches: DEFAULT_MAX_PATCHES,
    };
  }
  return {
    denyPatterns: input?.denyPatterns ?? [],
    maxWriteBytes: input?.maxWriteBytes ?? DEFAULT_MAX_WRITE_BYTES,
    maxPatches: input?.maxPatches ?? DEFAULT_MAX_PATCHES,
  };
}

function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^/]*");
  return new RegExp(`^${escaped}$`, "i");
}

function isDeniedRelativePath(relPosix: string, denyPatterns: string[]): boolean {
  const segments = relPosix.split("/").filter(Boolean);
  const baseName = segments[segments.length - 1] ?? "";

  for (const rawPattern of denyPatterns) {
    const pattern = rawPattern.trim();
    if (!pattern) continue;
    if (pattern.endsWith("/")) {
      const dirName = pattern.slice(0, -1).toLowerCase();
      if (segments.some((seg) => seg.toLowerCase() === dirName)) {
        return true;
      }
      continue;
    }
    const regex = globToRegex(pattern);
    if (regex.test(baseName) || regex.test(relPosix) || segments.some((seg) => regex.test(seg))) {
      return true;
    }
  }
  return false;
}

export function resolveSafeWritePath(
  repoRoot: string,
  relPath: string,
  extraDenyPatterns: string[] = []
): { ok: true; absPath: string; relPosix: string } | { ok: false; error: string } {
  const trimmed = relPath.trim();
  if (!trimmed || trimmed.includes("\0")) {
    return { ok: false, error: "Invalid empty or null-byte path" };
  }
  if (path.isAbsolute(trimmed)) {
    return { ok: false, error: `Absolute paths are blocked: ${trimmed}` };
  }

  const absRepo = path.resolve(repoRoot);
  const absTarget = path.resolve(absRepo, trimmed);
  const relFromRepo = path.relative(absRepo, absTarget);
  if (!relFromRepo || relFromRepo.startsWith("..") || path.isAbsolute(relFromRepo)) {
    return { ok: false, error: `Path traversal blocked: ${trimmed}` };
  }

  const relPosix = relFromRepo.split(path.sep).join("/");
  const combinedDeny = [...DEFAULT_DENY_PATTERNS, ...extraDenyPatterns];
  if (isDeniedRelativePath(relPosix, combinedDeny)) {
    return { ok: false, error: `Security denylist blocked path: ${relPosix}` };
  }

  if (fs.existsSync(absRepo)) {
    const realRepo = fs.realpathSync(absRepo);
    let probe = absTarget;
    while (!fs.existsSync(probe)) {
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    if (fs.existsSync(probe)) {
      const realProbe = fs.realpathSync(probe);
      if (realProbe !== realRepo && !realProbe.startsWith(realRepo + path.sep)) {
        return { ok: false, error: `Symlink escape blocked: ${relPosix}` };
      }
    }
  }

  return { ok: true, absPath: absTarget, relPosix };
}

export function buildLineDiff(before: string | null, after: string | null): string {
  if (before === null && after !== null) {
    return after
      .split("\n")
      .map((line) => `+ ${line}`)
      .join("\n");
  }
  if (before !== null && after === null) {
    return before
      .split("\n")
      .map((line) => `- ${line}`)
      .join("\n");
  }
  const oldLines = (before ?? "").split("\n");
  const newLines = (after ?? "").split("\n");

  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) {
    start += 1;
  }

  let endOld = oldLines.length - 1;
  let endNew = newLines.length - 1;
  while (endOld >= start && endNew >= start && oldLines[endOld] === newLines[endNew]) {
    endOld -= 1;
    endNew -= 1;
  }

  if (start > endOld && start > endNew) {
    return "(no changes)";
  }

  const out: string[] = [];
  const ctxBeforeStart = Math.max(0, start - 2);
  for (let i = ctxBeforeStart; i < start; i += 1) {
    out.push(`  ${oldLines[i] ?? ""}`);
  }
  for (let i = start; i <= endOld; i += 1) {
    out.push(`- ${oldLines[i] ?? ""}`);
  }
  for (let i = start; i <= endNew; i += 1) {
    out.push(`+ ${newLines[i] ?? ""}`);
  }
  const ctxAfterEnd = Math.min(oldLines.length - 1, endOld + 2);
  for (let i = endOld + 1; i <= ctxAfterEnd; i += 1) {
    out.push(`  ${oldLines[i] ?? ""}`);
  }
  return out.join("\n");
}

export function previewPatches(
  repoRoot: string,
  patches: CodePatch[],
  denyPatternsOrOpts?: string[] | PatchWriterOptions
): PatchPreviewResult {
  const opts = normalizeOptions(denyPatternsOrOpts);
  if (patches.length > opts.maxPatches) {
    return {
      ok: false,
      items: [
        {
          path: "(batch)",
          action: "update",
          reason: "Patch batch limit",
          ok: false,
          error: `Too many patches: ${patches.length} exceeds limit of ${opts.maxPatches}`,
          diff: "",
          nextContent: null,
          backupContent: null,
        },
      ],
    };
  }

  const items: PatchPreviewItem[] = [];

  for (const patch of patches) {
    const safe = resolveSafeWritePath(repoRoot, patch.path, opts.denyPatterns);
    if (!safe.ok) {
      items.push({
        path: patch.path,
        action: patch.action,
        reason: patch.reason,
        ok: false,
        error: safe.error,
        diff: "",
        nextContent: null,
        backupContent: null,
      });
      continue;
    }

    const exists = fs.existsSync(safe.absPath);
    const current = exists ? fs.readFileSync(safe.absPath, "utf8") : null;

    if (patch.action === "create") {
      if (exists) {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: `File already exists: ${safe.relPosix}`,
          diff: "",
          nextContent: null,
          backupContent: current,
        });
        continue;
      }
      if (typeof patch.content !== "string") {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: "create patch requires content",
          diff: "",
          nextContent: null,
          backupContent: null,
        });
        continue;
      }
      if (Buffer.byteLength(patch.content, "utf8") > opts.maxWriteBytes) {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: `File size exceeds maxWriteBytes (${opts.maxWriteBytes}): ${safe.relPosix}`,
          diff: "",
          nextContent: null,
          backupContent: null,
        });
        continue;
      }
      items.push({
        path: safe.relPosix,
        action: patch.action,
        reason: patch.reason,
        ok: true,
        diff: buildLineDiff(null, patch.content.replace(/\r\n/g, "\n")),
        nextContent: patch.content,
        backupContent: null,
      });
      continue;
    }

    if (patch.action === "delete") {
      if (!exists || current === null) {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: `File not found for delete: ${safe.relPosix}`,
          diff: "",
          nextContent: null,
          backupContent: null,
        });
        continue;
      }
      items.push({
        path: safe.relPosix,
        action: patch.action,
        reason: patch.reason,
        ok: true,
        diff: buildLineDiff(current.replace(/\r\n/g, "\n"), null),
        nextContent: null,
        backupContent: current,
      });
      continue;
    }

    if (!exists || current === null) {
      items.push({
        path: safe.relPosix,
        action: patch.action,
        reason: patch.reason,
        ok: false,
        error: `File not found for update: ${safe.relPosix}`,
        diff: "",
        nextContent: null,
        backupContent: null,
      });
      continue;
    }

    const hasCrlf = current.includes("\r\n");
    const normalizedCurrent = hasCrlf ? current.replace(/\r\n/g, "\n") : current;
    let nextNormalized: string;

    if (typeof patch.searchBlock === "string" && patch.searchBlock.length > 0) {
      const normalizedSearch = patch.searchBlock.replace(/\r\n/g, "\n");
      const firstIdx = normalizedCurrent.indexOf(normalizedSearch);
      if (firstIdx === -1) {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: `searchBlock not found in ${safe.relPosix}`,
          diff: "",
          nextContent: null,
          backupContent: current,
        });
        continue;
      }
      const secondIdx = normalizedCurrent.indexOf(normalizedSearch, firstIdx + normalizedSearch.length);
      if (secondIdx !== -1) {
        items.push({
          path: safe.relPosix,
          action: patch.action,
          reason: patch.reason,
          ok: false,
          error: `searchBlock matched multiple locations in ${safe.relPosix}`,
          diff: "",
          nextContent: null,
          backupContent: current,
        });
        continue;
      }
      const normalizedReplacement = (patch.replaceBlock ?? "").replace(/\r\n/g, "\n");
      nextNormalized =
        normalizedCurrent.slice(0, firstIdx) +
        normalizedReplacement +
        normalizedCurrent.slice(firstIdx + normalizedSearch.length);
    } else if (typeof patch.content === "string") {
      nextNormalized = patch.content.replace(/\r\n/g, "\n");
    } else {
      items.push({
        path: safe.relPosix,
        action: patch.action,
        reason: patch.reason,
        ok: false,
        error: "update patch requires searchBlock or content",
        diff: "",
        nextContent: null,
        backupContent: current,
      });
      continue;
    }

    const nextContent = hasCrlf ? nextNormalized.replace(/\n/g, "\r\n") : nextNormalized;
    if (Buffer.byteLength(nextContent, "utf8") > opts.maxWriteBytes) {
      items.push({
        path: safe.relPosix,
        action: patch.action,
        reason: patch.reason,
        ok: false,
        error: `File size exceeds maxWriteBytes (${opts.maxWriteBytes}): ${safe.relPosix}`,
        diff: "",
        nextContent: null,
        backupContent: current,
      });
      continue;
    }

    items.push({
      path: safe.relPosix,
      action: patch.action,
      reason: patch.reason,
      ok: true,
      diff: buildLineDiff(normalizedCurrent, nextNormalized),
      nextContent,
      backupContent: current,
    });
  }

  return {
    ok: items.every((item) => item.ok),
    items,
  };
}

export function applyPatches(
  repoRoot: string,
  patches: CodePatch[],
  denyPatternsOrOpts?: string[] | PatchWriterOptions
): PatchApplyResult {
  const opts = normalizeOptions(denyPatternsOrOpts);
  const preview = previewPatches(repoRoot, patches, opts);
  if (!preview.ok) {
    const failed = preview.items.find((item) => !item.ok);
    return {
      ok: false,
      appliedCount: 0,
      error: failed?.error ?? "Patch validation failed",
      files: [],
    };
  }

  const appliedFiles: PatchApplyResult["files"] = [];
  for (const item of preview.items) {
    const safe = resolveSafeWritePath(repoRoot, item.path, opts.denyPatterns);
    if (!safe.ok) {
      return { ok: false, appliedCount: appliedFiles.length, error: safe.error, files: appliedFiles };
    }
    if (item.action === "delete") {
      fs.unlinkSync(safe.absPath);
    } else {
      fs.mkdirSync(path.dirname(safe.absPath), { recursive: true });
      fs.writeFileSync(safe.absPath, item.nextContent ?? "", "utf8");
    }
    appliedFiles.push({
      path: item.path,
      action: item.action,
      backupContent: item.backupContent,
    });
  }

  return {
    ok: true,
    appliedCount: appliedFiles.length,
    files: appliedFiles,
  };
}
