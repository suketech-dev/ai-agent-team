import fs from "node:fs";
import path from "node:path";

export const DEFAULT_DENY_PATTERNS = [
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
  ".DS_Store",
];

function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[^/]*");
  return new RegExp(`^${escaped}$`, "i");
}

export function isDeniedRelativePath(relPath: string, denyPatterns: string[] = DEFAULT_DENY_PATTERNS): boolean {
  const relPosix = relPath.replace(/\\/g, "/");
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

export function resolveSafeRepoPath(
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
    while (true) {
      let lstat: fs.Stats | null = null;
      try {
        lstat = fs.lstatSync(probe);
      } catch {
        lstat = null;
      }
      if (lstat) {
        if (lstat.isSymbolicLink()) {
          const linkTarget = path.resolve(path.dirname(probe), fs.readlinkSync(probe));
          const resolvedLink = fs.existsSync(linkTarget) ? fs.realpathSync(linkTarget) : linkTarget;
          if (resolvedLink !== realRepo && !resolvedLink.startsWith(realRepo + path.sep)) {
            return { ok: false, error: `Symlink escape blocked: ${relPosix}` };
          }
        } else {
          const realProbe = fs.realpathSync(probe);
          if (realProbe !== realRepo && !realProbe.startsWith(realRepo + path.sep)) {
            return { ok: false, error: `Symlink escape blocked: ${relPosix}` };
          }
          break;
        }
      }
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
  }

  return { ok: true, absPath: absTarget, relPosix };
}

export function isBinaryBuffer(buf: Buffer, sampleBytes = 8192): boolean {
  const sampleLen = Math.min(buf.length, sampleBytes);
  for (let i = 0; i < sampleLen; i += 1) {
    if (buf[i] === 0) return true;
  }
  return false;
}
