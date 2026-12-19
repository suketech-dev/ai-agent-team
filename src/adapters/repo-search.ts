import fs from "node:fs";
import path from "node:path";
import { isBinaryBuffer, isDeniedRelativePath } from "./path-guard.js";

export interface SearchMatch {
  path: string;
  line: number;
  col: number;
  preview: string;
}

export interface SearchResult {
  query: string;
  truncated: boolean;
  totalMatches: number;
  matches: SearchMatch[];
}

export interface SearchOptions {
  caseSensitive?: boolean;
  maxMatches?: number;
  maxFilesScanned?: number;
  maxFileBytes?: number;
}

const IGNORED_DIRS = new Set([
  ".git",
  ".ai-team",
  "node_modules",
  "dist",
  "build",
  ".next",
  "coverage",
  ".cache",
  ".turbo",
]);

export function searchRepoFiles(
  repoRoot: string,
  rawQuery: string,
  opts: SearchOptions = {}
): SearchResult {
  const query = rawQuery.trim();
  const caseSensitive = Boolean(opts.caseSensitive);
  const maxMatches = Math.max(1, Math.min(100, opts.maxMatches ?? 60));
  const maxFilesScanned = opts.maxFilesScanned ?? 600;
  const maxFileBytes = opts.maxFileBytes ?? 128 * 1024;

  if (!query || !fs.existsSync(repoRoot)) {
    return { query, truncated: false, totalMatches: 0, matches: [] };
  }

  const needle = caseSensitive ? query : query.toLowerCase();
  const matches: SearchMatch[] = [];
  let scannedFiles = 0;
  let truncated = false;

  const stack: string[] = [repoRoot];

  while (stack.length > 0 && !truncated) {
    const dir = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      if (truncated) break;
      if (entry.isSymbolicLink()) continue;

      const abs = path.join(dir, entry.name);
      const relPosix = path.relative(repoRoot, abs).split(path.sep).join("/");
      if (!relPosix || isDeniedRelativePath(relPosix)) continue;

      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name)) continue;
        stack.push(abs);
        continue;
      }

      if (!entry.isFile()) continue;
      if (scannedFiles >= maxFilesScanned) {
        truncated = true;
        break;
      }
      scannedFiles += 1;

      let stat: fs.Stats;
      try {
        stat = fs.statSync(abs);
      } catch {
        continue;
      }
      if (stat.size === 0 || stat.size > maxFileBytes) continue;

      let buf: Buffer;
      try {
        buf = fs.readFileSync(abs);
      } catch {
        continue;
      }
      if (isBinaryBuffer(buf)) continue;

      const text = buf.toString("utf8");
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const lineText = lines[i] ?? "";
        const hay = caseSensitive ? lineText : lineText.toLowerCase();
        const idx = hay.indexOf(needle);
        if (idx === -1) continue;

        const trimmed = lineText.trim();
        const preview = trimmed.length > 160 ? trimmed.slice(0, 157) + "..." : trimmed;
        matches.push({
          path: relPosix,
          line: i + 1,
          col: idx + 1,
          preview,
        });

        if (matches.length >= maxMatches) {
          truncated = true;
          break;
        }
      }
    }
  }

  return {
    query,
    truncated,
    totalMatches: matches.length,
    matches,
  };
}
