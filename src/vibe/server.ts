import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { loadDotEnv } from "./env.js";
import { renderVibeHtml } from "./ui.js";
import { runVibeTeamLoop } from "./team-loop.js";
import type { StagedEdit, VibeEvent } from "./tools.js";
import { isBinaryBuffer, isDeniedRelativePath, resolveSafeRepoPath } from "../adapters/path-guard.js";
import {
  listSessions,
  loadSession,
  saveSession,
  type SessionRecord,
} from "./session-store.js";

const execFileAsync = promisify(execFile);
const studioRoot = process.cwd();
loadDotEnv(studioRoot);

const PORT = Number(process.env.VIBE_PORT ?? "4174");
const CSRF_TOKEN = randomBytes(16).toString("hex");
const MAX_BODY_BYTES = 262_144;
const WORKSPACES_FILE = path.join(studioRoot, ".ai-team", "workspaces.json");
const BLOCKED_ROOTS = new Set([
  "/",
  "/System",
  "/Library",
  "/usr",
  "/etc",
  "/bin",
  "/sbin",
  "/var",
  "/private",
  "/opt",
]);

function expandHome(input: string): string {
  if (input === "~") return os.homedir();
  if (input.startsWith("~/")) return path.join(os.homedir(), input.slice(2));
  return input;
}

function validateWorkspacePath(raw: string): { ok: true; absPath: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Workspace path is required" };
  const expanded = path.resolve(expandHome(trimmed));
  if (!fs.existsSync(expanded)) return { ok: false, error: `Directory not found: ${expanded}` };
  let real: string;
  try {
    real = fs.realpathSync(expanded);
  } catch {
    return { ok: false, error: `Cannot resolve directory: ${expanded}` };
  }
  const stat = fs.statSync(real);
  if (!stat.isDirectory()) return { ok: false, error: `Not a directory: ${real}` };
  const isBlockedRoot = Array.from(BLOCKED_ROOTS).some((root) =>
    root === "/" ? real === "/" : real === root || real.startsWith(root + path.sep)
  );
  if (isBlockedRoot) return { ok: false, error: `Refusing system directory: ${real}` };
  return { ok: true, absPath: real };
}

function loadRecentWorkspaces(): string[] {
  try {
    if (!fs.existsSync(WORKSPACES_FILE)) return [studioRoot];
    const parsed = JSON.parse(fs.readFileSync(WORKSPACES_FILE, "utf8")) as unknown;
    const list = Array.isArray(parsed)
      ? parsed.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      : [];
    return Array.from(new Set([studioRoot, ...list])).slice(0, 12);
  } catch {
    return [studioRoot];
  }
}

function recordRecentWorkspace(targetPath: string): string[] {
  const existing = loadRecentWorkspaces().filter((p) => p !== targetPath);
  const next = [targetPath, ...existing].slice(0, 12);
  try {
    fs.mkdirSync(path.dirname(WORKSPACES_FILE), { recursive: true });
    fs.writeFileSync(WORKSPACES_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  } catch {
    // non-fatal persistence failure
  }
  return next;
}

function getArgRepo(): string | null {
  const idx = process.argv.indexOf("--repo");
  const val = idx !== -1 ? process.argv[idx + 1] : undefined;
  if (val) return val;
  const eq = process.argv.find((a) => a.startsWith("--repo="));
  if (eq) return eq.slice("--repo=".length);
  return process.env.VIBE_TARGET ?? null;
}

let repoRoot = studioRoot;
const initialArg = getArgRepo();
if (initialArg) {
  const checked = validateWorkspacePath(initialArg);
  if (checked.ok) {
    repoRoot = checked.absPath;
    recordRecentWorkspace(repoRoot);
  } else {
    console.warn(`[vibe] Ignoring invalid target repo (${checked.error}), using ${studioRoot}`);
  }
}

let running = false;

function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      bytes += chunk.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error("Request body too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>);
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, code: number, payload: unknown): void {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function applySession(
  record: SessionRecord,
  onlyPaths?: string[]
): { applied: string[]; remainingPaths: string[]; status: SessionRecord["status"] } {
  const already = new Set(record.appliedPaths ?? []);
  const allowSet = onlyPaths && onlyPaths.length > 0 ? new Set(onlyPaths) : null;
  const targets = record.edits.filter((e) => !already.has(e.path) && (!allowSet || allowSet.has(e.path)));
  if (targets.length === 0) throw new Error("No unapplied matching staged files selected");

  const applied: string[] = [];
  const written: StagedEdit[] = [];
  try {
    for (const edit of targets) {
      const resolved = resolveSafeRepoPath(repoRoot, edit.path);
      if (!resolved.ok) throw new Error(resolved.error);
      if (edit.action === "delete") {
        if (fs.existsSync(resolved.absPath)) fs.unlinkSync(resolved.absPath);
      } else {
        fs.mkdirSync(path.dirname(resolved.absPath), { recursive: true });
        fs.writeFileSync(resolved.absPath, edit.afterContent ?? "", "utf8");
      }
      written.push(edit);
      applied.push(resolved.relPosix);
    }
  } catch (err) {
    for (const edit of written.reverse()) {
      const resolved = resolveSafeRepoPath(repoRoot, edit.path);
      if (!resolved.ok) continue;
      if (edit.beforeContent === null) {
        if (fs.existsSync(resolved.absPath)) fs.unlinkSync(resolved.absPath);
      } else {
        fs.mkdirSync(path.dirname(resolved.absPath), { recursive: true });
        fs.writeFileSync(resolved.absPath, edit.beforeContent, "utf8");
      }
    }
    throw err;
  }

  record.appliedPaths = Array.from(new Set([...already, ...applied]));
  const remainingPaths = record.edits
    .map((e) => e.path)
    .filter((p) => !record.appliedPaths.includes(p));
  record.status = remainingPaths.length === 0 ? "applied" : "partial";
  saveSession(repoRoot, record);
  return { applied, remainingPaths, status: record.status };
}

function undoSession(record: SessionRecord): { reverted: string[] } {
  const appliedSet = new Set(
    record.appliedPaths && record.appliedPaths.length > 0
      ? record.appliedPaths
      : record.edits.map((e) => e.path)
  );
  const reverted: string[] = [];
  for (const edit of record.edits) {
    if (!appliedSet.has(edit.path)) continue;
    const resolved = resolveSafeRepoPath(repoRoot, edit.path);
    if (!resolved.ok) throw new Error(resolved.error);
    if (edit.beforeContent === null) {
      if (fs.existsSync(resolved.absPath)) fs.unlinkSync(resolved.absPath);
    } else {
      fs.mkdirSync(path.dirname(resolved.absPath), { recursive: true });
      fs.writeFileSync(resolved.absPath, edit.beforeContent, "utf8");
    }
    reverted.push(resolved.relPosix);
  }
  record.status = "reverted";
  saveSession(repoRoot, record);
  return { reverted };
}

function detectVerifyScripts(targetRoot: string): string[] {
  const pkgPath = path.join(targetRoot, "package.json");
  if (!fs.existsSync(pkgPath)) return [];
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as { scripts?: Record<string, string> };
    const scripts = pkg.scripts ?? {};
    return ["typecheck", "test"].filter((name) => typeof scripts[name] === "string" && scripts[name].trim().length > 0);
  } catch {
    return [];
  }
}

async function runVerifyChecks(): Promise<{ ok: boolean; output: string }> {
  const scripts = detectVerifyScripts(repoRoot);
  if (scripts.length === 0) {
    return {
      ok: true,
      output: `Applied in ${repoRoot}.\nNo "typecheck" or "test" script found in target package.json — skipped automatic checks.`,
    };
  }
  const logs: string[] = [];
  for (const script of scripts) {
    try {
      const { stdout, stderr } = await execFileAsync("npm", ["run", script], {
        cwd: repoRoot,
        timeout: 60_000,
        maxBuffer: 512_000,
      });
      logs.push(`PASS: npm run ${script}\n${(stdout || stderr || "").trim().slice(-800)}`);
    } catch (err: unknown) {
      const e = err as { stdout?: string; stderr?: string; message?: string };
      logs.push(`FAIL: npm run ${script}\n${(e.stdout || e.stderr || e.message || "").trim().slice(-1200)}`);
      return { ok: false, output: logs.join("\n\n") };
    }
  }
  return { ok: true, output: logs.join("\n\n") };
}

async function handleSseRun(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  prompt: string,
  mode: "team" | "fast"
): Promise<void> {
  if (running) {
    sendJson(res, 409, { error: "Another Vibe run is already in progress" });
    return;
  }

  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  const emit = (ev: VibeEvent) => {
    res.write(`data: ${JSON.stringify(ev)}\n\n`);
  };

  const abort = new AbortController();
  res.on("close", () => { if (!res.writableEnded) abort.abort(); });

  running = true;
  try {
    const result = await runVibeTeamLoop({
      repoRoot,
      prompt,
      mode,
      signal: abort.signal,
      onEvent: emit,
    });
    saveSession(repoRoot, {
      id: result.sessionId,
      prompt,
      mode,
      createdAt: new Date().toISOString(),
      status: "pending",
      appliedPaths: [],
      edits: result.stagedEdits,
    });
  } catch (err) {
    emit({ type: "error", message: err instanceof Error ? err.message : String(err) });
  } finally {
    running = false;
    res.end();
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);

  if (req.method === "GET" && url.pathname === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(
      renderVibeHtml({
        csrfToken: CSRF_TOKEN,
        repoName: path.basename(repoRoot),
        modelName: process.env.VIBE_MODEL ?? "gemini-3.8-flash",
      })
    );
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vibe/workspace") {
    sendJson(res, 200, {
      repoRoot,
      repoName: path.basename(repoRoot),
      studioRoot,
      recent: loadRecentWorkspaces(),
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vibe/sessions") {
    sendJson(res, 200, { sessions: listSessions(repoRoot) });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vibe/files") {
    const files: Array<{ path: string; size: number; mtimeMs: number }> = [];
    const MAX_FILES = 1000;
    const walk = (dirAbs: string) => {
      if (files.length >= MAX_FILES) return;
      for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
        if (files.length >= MAX_FILES) return;
        const full = path.join(dirAbs, entry.name);
        const rel = path.relative(repoRoot, full).replace(/\\/g, "/");
        if (isDeniedRelativePath(rel) || isDeniedRelativePath(`${rel}/`)) continue;
        if (entry.isDirectory()) {
          walk(full);
        } else if (entry.isFile()) {
          const st = fs.statSync(full);
          files.push({ path: rel, size: st.size, mtimeMs: st.mtimeMs });
        }
      }
    };
    walk(repoRoot);
    files.sort((a, b) => a.path.localeCompare(b.path));
    sendJson(res, 200, { files, truncated: files.length >= MAX_FILES });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/vibe/file") {
    const rel = url.searchParams.get("path") ?? "";
    const resolved = resolveSafeRepoPath(repoRoot, rel);
    if (!resolved.ok) { sendJson(res, 403, { error: resolved.error }); return; }
    if (!fs.existsSync(resolved.absPath)) { sendJson(res, 404, { error: "File not found" }); return; }
    const st = fs.statSync(resolved.absPath);
    if (!st.isFile() || st.size > 200_000) { sendJson(res, 400, { error: "File too large or not a file" }); return; }
    const buf = fs.readFileSync(resolved.absPath);
    if (isBinaryBuffer(buf)) { sendJson(res, 400, { error: "Binary file preview not supported" }); return; }
    sendJson(res, 200, { path: resolved.relPosix, size: st.size, content: buf.toString("utf8") });
    return;
  }

  if (req.method === "POST" && url.pathname.startsWith("/api/vibe/")) {
    const origin = req.headers.origin;
    if (origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}`) {
      sendJson(res, 403, { error: "Cross-origin request blocked" });
      return;
    }
    if (req.headers["x-vibe-token"] !== CSRF_TOKEN) {
      sendJson(res, 403, { error: "Invalid CSRF token" });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, 400, { error: String(err) });
      return;
    }

    if (url.pathname === "/api/vibe/workspace/browse") {
      if (running) {
        sendJson(res, 409, { error: "Cannot switch workspace while a Vibe run is in progress" });
        return;
      }
      if (process.platform !== "darwin") {
        sendJson(res, 501, { error: "Folder picker is currently supported on macOS only" });
        return;
      }
      try {
        const { stdout } = await execFileAsync("osascript", [
          "-e",
          'POSIX path of (choose folder with prompt "Select Target Project Folder")',
        ]);
        const picked = stdout.trim();
        sendJson(res, 200, { cancelled: !picked, path: picked });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("-128") || msg.includes("User canceled")) {
          sendJson(res, 200, { cancelled: true });
        } else {
          sendJson(res, 500, { error: "Cannot open folder picker" });
        }
      }
      return;
    }

    if (url.pathname === "/api/vibe/workspace") {
      if (running) {
        sendJson(res, 409, { error: "Cannot switch workspace while a Vibe run is in progress" });
        return;
      }
      const nextPath = typeof body.path === "string" ? body.path : "";
      const checked = validateWorkspacePath(nextPath);
      if (!checked.ok) {
        sendJson(res, 400, { error: checked.error });
        return;
      }
      repoRoot = checked.absPath;
      const recent = recordRecentWorkspace(repoRoot);
      sendJson(res, 200, {
        repoRoot,
        repoName: path.basename(repoRoot),
        studioRoot,
        recent,
      });
      return;
    }

    if (url.pathname === "/api/vibe/run") {
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      const mode = body.mode === "fast" ? "fast" : "team";
      if (!prompt) {
        sendJson(res, 400, { error: "prompt is required" });
        return;
      }
      await handleSseRun(req, res, prompt, mode);
      return;
    }

    if (url.pathname === "/api/vibe/fix") {
      const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
      const verifyOutput = typeof body.verifyOutput === "string" ? body.verifyOutput.trim() : "";
      const prev = loadSession(repoRoot, sessionId);
      if (!prev) {
        sendJson(res, 404, { error: "Session not found" });
        return;
      }
      const fixPrompt = [
        `Fix the verification failure from the previous edits.`,
        `Original task: ${prev.prompt}`,
        `Files touched: ${prev.edits.map((e) => e.path).join(", ")}`,
        `Verification output:\n${verifyOutput.slice(0, 4_000)}`,
        `Keep the fix minimal and include .js extensions on relative ESM imports.`,
      ].join("\n\n");
      await handleSseRun(req, res, fixPrompt, "fast");
      return;
    }

    const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    const record = loadSession(repoRoot, sessionId);
    if (!record) {
      sendJson(res, 404, { error: "Session not found" });
      return;
    }

    try {
      if (url.pathname === "/api/vibe/accept") {
        if (record.status !== "pending" && record.status !== "partial") {
          sendJson(res, 409, { error: `Session is already ${record.status}` });
          return;
        }
        const onlyPaths = Array.isArray(body.paths)
          ? body.paths.filter((p): p is string => typeof p === "string")
          : undefined;
        const appliedResult = applySession(record, onlyPaths);
        const verify = await runVerifyChecks();
        sendJson(res, 200, { ...appliedResult, verify });
        return;
      }

      if (url.pathname === "/api/vibe/reject") {
        record.status = "rejected";
        saveSession(repoRoot, record);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (url.pathname === "/api/vibe/undo") {
        if (record.status !== "applied" && record.status !== "partial") {
          sendJson(res, 409, { error: `Session status is ${record.status}` });
          return;
        }
        sendJson(res, 200, undoSession(record));
        return;
      }
    } catch (err) {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
      return;
    }
  }

  sendJson(res, 404, { error: "Not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Vibe Coding Studio v2 ready at http://127.0.0.1:${PORT} (workspace: ${repoRoot})`);
});