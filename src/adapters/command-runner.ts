import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const ALLOWED_VERIFY_ACTIONS = ["typecheck", "test", "build"] as const;
export type VerifyAction = (typeof ALLOWED_VERIFY_ACTIONS)[number];

export interface VerifyRunOptions {
  timeoutMs?: number;
  maxOutputBytes?: number;
}

export interface VerifyRunResult {
  ok: boolean;
  action: VerifyAction;
  command: string;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  output: string;
}

const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_OUTPUT_BYTES = 32_768;

const SAFE_ENV_KEYS = ["PATH", "HOME", "USER", "SHELL", "LANG", "LC_ALL", "TERM", "TMPDIR", "NODE_ENV"] as const;

function buildSafeChildEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { CI: "1", FORCE_COLOR: "0" };
  for (const key of SAFE_ENV_KEYS) {
    if (process.env[key]) {
      env[key] = process.env[key];
    }
  }
  return env;
}

export function detectVerifyScripts(repoRoot: string): VerifyAction[] {
  const pkgPath = path.join(path.resolve(repoRoot), "package.json");
  if (!fs.existsSync(pkgPath)) return [];
  try {
    const raw = fs.readFileSync(pkgPath, "utf8");
    const parsed = JSON.parse(raw) as { scripts?: Record<string, unknown> };
    const scripts = parsed.scripts ?? {};
    return ALLOWED_VERIFY_ACTIONS.filter(
      (action) => typeof scripts[action] === "string" && String(scripts[action]).trim().length > 0
    );
  } catch {
    return [];
  }
}

function appendCapped(current: string, chunk: string, maxBytes: number): string {
  const next = current + chunk;
  if (Buffer.byteLength(next, "utf8") <= maxBytes) return next;
  const buf = Buffer.from(next, "utf8");
  const sliced = buf.subarray(buf.length - maxBytes).toString("utf8");
  return "...(output truncated)...\n" + sliced;
}

export function runVerifyCommand(
  repoRoot: string,
  action: VerifyAction,
  opts: VerifyRunOptions = {}
): Promise<VerifyRunResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxOutputBytes = opts.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;
  const startedAt = Date.now();
  const command = `npm run ${action}`;

  const available = detectVerifyScripts(repoRoot);
  if (!available.includes(action)) {
    return Promise.resolve({
      ok: false,
      action,
      command,
      exitCode: -1,
      timedOut: false,
      durationMs: Date.now() - startedAt,
      output: `ไม่พบสคริปต์ "${action}" ใน package.json ของโปรเจกต์นี้`,
    });
  }

  return new Promise((resolve) => {
    const npmBin = process.platform === "win32" ? "npm.cmd" : "npm";
    const useProcessGroup = process.platform !== "win32";
    const child = spawn(npmBin, ["run", action], {
      cwd: path.resolve(repoRoot),
      shell: false,
      detached: useProcessGroup,
      env: buildSafeChildEnv(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    const killProcessTree = (signal: NodeJS.Signals) => {
      if (useProcessGroup && child.pid) {
        try {
          process.kill(-child.pid, signal);
          return;
        } catch {}
      }
      try {
        child.kill(signal);
      } catch {}
    };

    let output = "";
    let timedOut = false;
    let settled = false;

    const finish = (exitCode: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ok: !timedOut && exitCode === 0,
        action,
        command,
        exitCode,
        timedOut,
        durationMs: Date.now() - startedAt,
        output: output.trim() || (exitCode === 0 ? "(completed with no output)" : "(no output)"),
      });
    };

    const timer = setTimeout(() => {
      timedOut = true;
      output = appendCapped(output, `\n[timeout after ${timeoutMs}ms]`, maxOutputBytes);
      killProcessTree("SIGTERM");
      setTimeout(() => {
        killProcessTree("SIGKILL");
        finish(null);
      }, 400);
    }, timeoutMs);

    child.stdout.on("data", (buf: Buffer) => {
      output = appendCapped(output, buf.toString("utf8"), maxOutputBytes);
    });
    child.stderr.on("data", (buf: Buffer) => {
      output = appendCapped(output, buf.toString("utf8"), maxOutputBytes);
    });
    child.on("error", (err) => {
      output = appendCapped(output, `\n${err.message}`, maxOutputBytes);
      finish(-1);
    });
    child.on("close", (code) => {
      finish(code);
    });
  });
}
