import fs from "node:fs";
import path from "node:path";
import { Type, type FunctionDeclaration } from "@google/genai";
import {
  isBinaryBuffer,
  isDeniedRelativePath,
  resolveSafeRepoPath,
} from "../adapters/path-guard.js";
import { searchRepoFiles } from "../adapters/repo-search.js";

export interface StagedEdit {
  path: string;
  action: "create" | "update" | "delete";
  reason: string;
  beforeContent: string | null;
  afterContent: string | null;
  diff: string;
}

export interface VibeEvent {
  type: "status" | "tool_call" | "staged_edit" | "message" | "error" | "done";
  message?: string;
  tool?: string;
  args?: Record<string, unknown>;
  edit?: StagedEdit;
  sessionId?: string;
}

const MAX_READ_BYTES = 200_000;
const MAX_WRITE_BYTES = 262_144;
const MAX_LIST_FILES = 300;

export const VIBE_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "list_files",
    description: "List safe project files inside the repository.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        subdir: { type: Type.STRING, description: "Optional relative subdirectory, e.g. src/ui" },
      },
    },
  },
  {
    name: "search_code",
    description: "Search text across safe repository files.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: "Text query to search" },
        caseSensitive: { type: Type.BOOLEAN },
      },
      required: ["query"],
    },
  },
  {
    name: "read_file",
    description: "Read a safe UTF-8 file from the repository or its staged version.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path, e.g. src/config.ts" },
      },
      required: ["path"],
    },
  },
  {
    name: "edit_file",
    description:
      "Surgically replace an exact existing snippet in a repo file and stage the edit for review. Preferred over propose_edit for modifying existing files.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Repo-relative file path" },
        search: { type: Type.STRING, description: "Exact existing substring to find" },
        replace: { type: Type.STRING, description: "Replacement substring" },
        replaceAll: {
          type: Type.BOOLEAN,
          description: "Replace all occurrences when true (default: false; fails if ambiguous)",
        },
        summary: { type: Type.STRING, description: "Short description of the edit" },
      },
      required: ["path", "search", "replace"],
    },
  },
  {
    name: "propose_edit",
    description: "Stage a full-file create or update for user review (does NOT write to disk until accepted).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path" },
        reason: { type: Type.STRING, description: "Short explanation of why this file changes" },
        content: { type: Type.STRING, description: "Complete new UTF-8 file content" },
      },
      required: ["path", "reason", "content"],
    },
  },
  {
    name: "propose_delete",
    description: "Stage a file deletion for user review (does NOT delete until accepted).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        path: { type: Type.STRING, description: "Relative file path" },
        reason: { type: Type.STRING, description: "Short explanation of why this file is deleted" },
      },
      required: ["path", "reason"],
    },
  },
];

function walkSafeFiles(repoRoot: string, dirAbs: string, out: string[]): void {
  if (out.length >= MAX_LIST_FILES) return;
  const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
  for (const entry of entries) {
    if (out.length >= MAX_LIST_FILES) return;
    const full = path.join(dirAbs, entry.name);
    const rel = path.relative(repoRoot, full).replace(/\\/g, "/");
    if (isDeniedRelativePath(rel) || isDeniedRelativePath(`${rel}/`)) continue;
    if (entry.isDirectory()) {
      walkSafeFiles(repoRoot, full, out);
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
}

export function executeVibeTool(
  repoRoot: string,
  staged: Map<string, StagedEdit>,
  name: string,
  rawArgs: Record<string, unknown>,
  onEvent: (ev: VibeEvent) => void
): Record<string, unknown> {
  if (name === "list_files") {
    const subdir = typeof rawArgs.subdir === "string" ? rawArgs.subdir.trim() : "";
    let startAbs = repoRoot;
    if (subdir) {
      const resolved = resolveSafeRepoPath(repoRoot, subdir);
      if (!resolved.ok) return { error: resolved.error };
      startAbs = resolved.absPath;
    }
    if (!fs.existsSync(startAbs)) return { error: `Directory not found: ${subdir}` };
    if (!fs.statSync(startAbs).isDirectory()) return { error: `Not a directory: ${subdir}` };
    const files: string[] = [];
    walkSafeFiles(repoRoot, startAbs, files);
    return { files, truncated: files.length >= MAX_LIST_FILES };
  }

  if (name === "search_code") {
    const query = typeof rawArgs.query === "string" ? rawArgs.query : "";
    if (!query.trim()) return { error: "query is required" };
    return searchRepoFiles(repoRoot, query, {
      caseSensitive: rawArgs.caseSensitive === true,
      maxMatches: 40,
    }) as unknown as Record<string, unknown>;
  }

  if (name === "read_file") {
    const rel = typeof rawArgs.path === "string" ? rawArgs.path : "";
    const resolved = resolveSafeRepoPath(repoRoot, rel);
    if (!resolved.ok) return { error: resolved.error };
    const existingStaged = staged.get(resolved.relPosix);
    if (existingStaged) {
      if (existingStaged.action === "delete") return { error: "File is staged for deletion" };
      return { path: resolved.relPosix, staged: true, content: existingStaged.afterContent ?? "" };
    }
    if (!fs.existsSync(resolved.absPath)) return { error: `File not found: ${resolved.relPosix}` };
    const stat = fs.statSync(resolved.absPath);
    if (!stat.isFile()) return { error: `Not a file: ${resolved.relPosix}` };
    if (stat.size > MAX_READ_BYTES) {
      return { error: `File exceeds ${MAX_READ_BYTES} bytes limit` };
    }
    const buf = fs.readFileSync(resolved.absPath);
    if (isBinaryBuffer(buf)) return { error: "Binary file cannot be read as UTF-8" };
    return { path: resolved.relPosix, staged: false, content: buf.toString("utf8") };
  }

  if (name === "edit_file") {
    const relPath = typeof rawArgs.path === "string" ? rawArgs.path : "";
    const search = typeof rawArgs.search === "string" ? rawArgs.search : "";
    const replace = typeof rawArgs.replace === "string" ? rawArgs.replace : "";
    const replaceAll = rawArgs.replaceAll === true;
    const reason =
      typeof rawArgs.reason === "string" && rawArgs.reason.trim()
        ? rawArgs.reason.trim()
        : typeof rawArgs.summary === "string" && rawArgs.summary.trim()
          ? rawArgs.summary.trim()
          : "Surgical edit";

    if (!search.length) {
      return { error: "edit_file requires a non-empty search string" };
    }

    const resolved = resolveSafeRepoPath(repoRoot, relPath);
    if (!resolved.ok) return { error: resolved.error };

    const existingStaged = staged.get(resolved.relPosix);
    let baseContent = "";
    let beforeContent: string | null = null;

    if (existingStaged) {
      if (existingStaged.action === "delete" || existingStaged.afterContent === null) {
        return { error: `Cannot edit deleted staged file: ${resolved.relPosix}` };
      }
      baseContent = existingStaged.afterContent;
      beforeContent = existingStaged.beforeContent;
    } else {
      if (!fs.existsSync(resolved.absPath)) {
        return { error: `File not found for edit_file: ${resolved.relPosix}` };
      }
      const st = fs.statSync(resolved.absPath);
      if (!st.isFile()) return { error: `Target is not a file: ${resolved.relPosix}` };
      if (st.size > MAX_READ_BYTES) {
        return { error: `File exceeds ${MAX_READ_BYTES} bytes limit` };
      }
      const buf = fs.readFileSync(resolved.absPath);
      if (isBinaryBuffer(buf)) {
        return { error: `Binary file cannot be edited: ${resolved.relPosix}` };
      }
      baseContent = buf.toString("utf8");
      beforeContent = baseContent;
    }

    const firstIdx = baseContent.indexOf(search);
    if (firstIdx === -1) {
      return { error: `Search snippet not found in ${resolved.relPosix}` };
    }
    if (!replaceAll && baseContent.indexOf(search, firstIdx + search.length) !== -1) {
      return {
        error: `Search snippet matched multiple locations in ${resolved.relPosix}; provide more context or set replaceAll: true`,
      };
    }

    const afterContent = replaceAll
      ? baseContent.split(search).join(replace)
      : baseContent.slice(0, firstIdx) + replace + baseContent.slice(firstIdx + search.length);

    const action: StagedEdit["action"] = beforeContent === null ? "create" : "update";
    const diff = buildLineDiff(beforeContent ?? "", afterContent);
    const edit: StagedEdit = {
      path: resolved.relPosix,
      action,
      reason: existingStaged ? `${existingStaged.reason}; ${reason}` : reason,
      beforeContent,
      afterContent,
      diff,
    };
    staged.set(resolved.relPosix, edit);
    onEvent({ type: "staged_edit", edit });
    return { ok: true, path: resolved.relPosix, action, replacements: replaceAll ? "all" : 1 };
  }

  if (name === "propose_edit") {
    const rel = typeof rawArgs.path === "string" ? rawArgs.path : "";
    const reason = typeof rawArgs.reason === "string" ? rawArgs.reason.trim() : "Proposed edit";
    const content = typeof rawArgs.content === "string" ? rawArgs.content : null;
    if (content === null) return { error: "content must be a string" };
    if (Buffer.byteLength(content, "utf8") > MAX_WRITE_BYTES) {
      return { error: `Content exceeds ${MAX_WRITE_BYTES} bytes limit` };
    }
    const resolved = resolveSafeRepoPath(repoRoot, rel);
    if (!resolved.ok) return { error: resolved.error };

    let beforeContent: string | null = null;
    if (fs.existsSync(resolved.absPath)) {
      const stat = fs.statSync(resolved.absPath);
      if (!stat.isFile()) return { error: `Cannot edit a directory: ${resolved.relPosix}` };
      beforeContent = fs.readFileSync(resolved.absPath, "utf8");
    }
    const action: StagedEdit["action"] = beforeContent === null ? "create" : "update";
    const edit: StagedEdit = {
      path: resolved.relPosix,
      action,
      reason,
      beforeContent,
      afterContent: content,
      diff: buildLineDiff(beforeContent, content),
    };
    staged.set(resolved.relPosix, edit);
    onEvent({ type: "staged_edit", edit });
    return { ok: true, staged: true, path: resolved.relPosix, action };
  }

  if (name === "propose_delete") {
    const rel = typeof rawArgs.path === "string" ? rawArgs.path : "";
    const reason = typeof rawArgs.reason === "string" ? rawArgs.reason.trim() : "Proposed deletion";
    const resolved = resolveSafeRepoPath(repoRoot, rel);
    if (!resolved.ok) return { error: resolved.error };
    if (!fs.existsSync(resolved.absPath)) return { error: `File not found: ${resolved.relPosix}` };
    const stat = fs.statSync(resolved.absPath);
    if (!stat.isFile()) return { error: `Cannot delete a directory: ${resolved.relPosix}` };
    const beforeContent = fs.readFileSync(resolved.absPath, "utf8");
    const edit: StagedEdit = {
      path: resolved.relPosix,
      action: "delete",
      reason,
      beforeContent,
      afterContent: null,
      diff: buildLineDiff(beforeContent, null),
    };
    staged.set(resolved.relPosix, edit);
    onEvent({ type: "staged_edit", edit });
    return { ok: true, staged: true, path: resolved.relPosix, action: "delete" };
  }

  return { error: `Unknown tool: ${name}` };
}

export interface VibeRunResult {
  sessionId: string;
  model: string;
  summary: string;
  stagedEdits: StagedEdit[];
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
