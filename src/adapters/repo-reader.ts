import fs from "node:fs";
import path from "node:path";
export function isPathDenied(rel: string, patterns: string[]): boolean {
  const n = rel.replace(/\\/g, "/");
  const segs = n.split("/");
  const base = segs[segs.length - 1] ?? "";
  return patterns.some((p) =>
    p.endsWith("/") ? segs.includes(p.slice(0, -1)) :
    p.startsWith("*.") ? base.toLowerCase().endsWith(p.slice(1).toLowerCase()) :
    p.endsWith("*") ? base.toLowerCase().startsWith(p.slice(0, -1).toLowerCase()) :
    base === p || n === p
  );
}
export function readRepoSnapshot(root: string, opts: { maxFileBytes: number; maxTotalBytes: number; denyPatterns: string[] }) {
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
