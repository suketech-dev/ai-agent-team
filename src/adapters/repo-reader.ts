import fs from "node:fs";
import path from "node:path";
import { isBinaryBuffer, isDeniedRelativePath } from "./path-guard.js";

export interface SelectedFileContent {
  relativePath: string;
  content: string;
  bytes: number;
}

export interface SelectedFilesResult {
  included: SelectedFileContent[];
  skipped: Array<{ path: string; reason: string }>;
}

export function isPathDenied(rel: string, patterns: string[]): boolean {
  return isDeniedRelativePath(rel, patterns);
}

export function readRepoSnapshot(
  root: string,
  opts: { maxFileBytes: number; maxTotalBytes: number; denyPatterns: string[] }
): Array<{ relativePath: string; bytes: number }> {
  const out: Array<{ relativePath: string; bytes: number }> = [];
  let total = 0;
  const walk = (dir: string) => {
    if (total >= opts.maxTotalBytes) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (total >= opts.maxTotalBytes) return;
      const abs = path.join(dir, e.name);
      const rel = path.relative(root, abs).replace(/\\/g, "/");
      if (isPathDenied(e.isDirectory() ? `${rel}/` : rel, opts.denyPatterns)) continue;
      if (e.isDirectory()) walk(abs);
      else if (e.isFile()) {
        const size = fs.statSync(abs).size;
        if (size <= opts.maxFileBytes && total + size <= opts.maxTotalBytes) {
          out.push({ relativePath: rel, bytes: size });
          total += size;
        }
      }
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}

export function readSelectedFiles(
  repoRoot: string,
  requestedPaths: string[],
  opts: { maxFileBytes: number; maxTotalBytes: number; denyPatterns: string[] }
): SelectedFilesResult {
  const resolvedRoot = path.resolve(repoRoot);
  const realRoot = fs.existsSync(resolvedRoot) ? fs.realpathSync(resolvedRoot) : resolvedRoot;
  const included: SelectedFileContent[] = [];
  const skipped: Array<{ path: string; reason: string }> = [];
  let totalBytes = 0;

  for (const raw of requestedPaths) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const abs = path.resolve(resolvedRoot, trimmed);
    const rel = path.relative(resolvedRoot, abs).replace(/\\/g, "/");

    if (rel.startsWith("..") || path.isAbsolute(rel)) {
      skipped.push({ path: trimmed, reason: "outside_repo" });
      continue;
    }
    if (isPathDenied(rel, opts.denyPatterns)) {
      skipped.push({ path: rel, reason: "denied_by_policy" });
      continue;
    }
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      skipped.push({ path: rel, reason: "not_found" });
      continue;
    }
    const realFile = fs.realpathSync(abs);
    if (realFile !== realRoot && !realFile.startsWith(realRoot + path.sep)) {
      skipped.push({ path: rel, reason: "outside_repo" });
      continue;
    }
    const stat = fs.statSync(abs);
    if (stat.size > opts.maxFileBytes || totalBytes + stat.size > opts.maxTotalBytes) {
      skipped.push({ path: rel, reason: "size_limit_exceeded" });
      continue;
    }
    const buf = fs.readFileSync(abs);
    if (isBinaryBuffer(buf, buf.length)) {
      skipped.push({ path: rel, reason: "binary_file" });
      continue;
    }
    included.push({ relativePath: rel, content: buf.toString("utf8"), bytes: stat.size });
    totalBytes += stat.size;
  }

  return { included, skipped };
}
