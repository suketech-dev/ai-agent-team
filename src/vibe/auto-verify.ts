import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { StagedEdit } from "./tools.js";

const execFileAsync = promisify(execFile);

export interface AutoVerifyResult {
  passed: boolean;
  command: string;
  output: string;
  durationMs: number;
}

const ALLOWED_VERIFY_SCRIPTS = new Set(["typecheck", "test", "check"]);

export function resolveVerifyCommand(repoRoot: string): { cmd: string; args: string[]; label: string } | null {
  const pkgPath = path.join(repoRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { scripts?: Record<string, string> };
    const scripts = pkg.scripts ?? {};
    if (scripts.typecheck && ALLOWED_VERIFY_SCRIPTS.has("typecheck")) {
      return { cmd: "npm", args: ["run", "typecheck"], label: "npm run typecheck" };
    }
    if (scripts.test && ALLOWED_VERIFY_SCRIPTS.has("test")) {
      return { cmd: "npm", args: ["test", "--", "--run"], label: "npm test -- --run" };
    }
    return null;
  } catch {
    return null;
  }
}

function copyTreeShallow(srcDir: string, destDir: string): void {
  fs.mkdirSync(destDir, { recursive: true });
  const skip = new Set([".git", "node_modules", ".ai-team", "dist"]);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeShallow(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export async function runStagedAutoVerify(params: {
  repoRoot: string;
  staged: Map<string, StagedEdit>;
  timeoutMs?: number;
}): Promise<AutoVerifyResult | null> {
  const plan = resolveVerifyCommand(params.repoRoot);
  if (!plan) return null;

  const started = Date.now();
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-verify-"));
  try {
    copyTreeShallow(params.repoRoot, tmpRoot);

    const nodeModulesSrc = path.join(params.repoRoot, "node_modules");
    const nodeModulesDst = path.join(tmpRoot, "node_modules");
    if (fs.existsSync(nodeModulesSrc) && !fs.existsSync(nodeModulesDst)) {
      fs.symlinkSync(nodeModulesSrc, nodeModulesDst, "dir");
    }

    for (const edit of params.staged.values()) {
      const target = path.join(tmpRoot, edit.path);
      if (edit.action === "delete" || edit.afterContent === null) {
        if (fs.existsSync(target)) fs.rmSync(target, { force: true });
        continue;
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, edit.afterContent, "utf8");
    }

    const { stdout, stderr } = await execFileAsync(plan.cmd, plan.args, {
      cwd: tmpRoot,
      timeout: params.timeoutMs ?? 60_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const combined = [stdout, stderr].filter(Boolean).join("\n").trim();
    return {
      passed: true,
      command: plan.label,
      output: combined.slice(-4_000),
      durationMs: Date.now() - started,
    };
  } catch (err: unknown) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const combined = [e.stdout, e.stderr, e.message].filter(Boolean).join("\n").trim();
    return {
      passed: false,
      command: plan.label,
      output: combined.slice(-4_000),
      durationMs: Date.now() - started,
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}
