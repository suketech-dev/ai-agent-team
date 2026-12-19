import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderControlPlaneHtml } from "./studio-html.js";
import { applyPatches, DEFAULT_MAX_WRITE_BYTES, previewPatches, resolveSafeWritePath } from "../adapters/repo-writer.js";
import type { CodePatch } from "../contracts/handoff.js";
import http from "node:http";
import { z } from "zod";
import type { ModelsConfig, SquadsConfig } from "../config.js";
import { GeminiFreeAdapter } from "../adapters/gemini-free.js";
import { readRepoSnapshot } from "../adapters/repo-reader.js";
import type { ModelAdapter } from "../adapters/types.js";
import { OrchestratorEngine } from "../orchestrator/engine.js";
import { TeamStore, type RunMode } from "../store/db.js";

const SaveFileBodySchema = z
  .object({
    path: z.string().trim().min(1).max(1000),
    content: z.string(),
  })
  .strict();

const SwitchProjectBodySchema = z
  .object({
    path: z.string().trim().min(1).max(1000),
  })
  .strict();

function listProjectsUnderHome(): Array<{ name: string; path: string }> {
  const projectsRoot = path.join(os.homedir(), "Projects");
  if (!fs.existsSync(projectsRoot)) return [];
  try {
    return fs
      .readdirSync(projectsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "node_modules")
      .map((d) => ({ name: d.name, path: path.join(projectsRoot, d.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

function resolveAllowedProjectDir(inputPath: string): { ok: true; absPath: string } | { ok: false; error: string } {
  const expanded = inputPath.startsWith("~/")
    ? path.join(os.homedir(), inputPath.slice(2))
    : inputPath === "~"
      ? os.homedir()
      : inputPath;
  const resolved = path.resolve(expanded);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { ok: false, error: "ไม่พบโฟลเดอร์โปรเจกต์ที่ระบุ" };
  }
  const realTarget = fs.realpathSync(resolved);
  const realHome = fs.realpathSync(os.homedir());
  const allowedRoots = [realHome];
  if (process.env.VITEST) {
    allowedRoots.push(fs.realpathSync(os.tmpdir()));
  }
  const insideAllowed = allowedRoots.some(
    (root) => realTarget === root || realTarget.startsWith(root + path.sep)
  );
  if (!insideAllowed) {
    return { ok: false, error: "อนุญาตให้เปิดเฉพาะโฟลเดอร์ภายใต้ Home Directory เท่านั้น" };
  }
  return { ok: true, absPath: realTarget };
}

const ApproveBodySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    note: z.string().max(500).optional(),
  })
  .strict();

const CreateRunBodySchema = z
  .object({
    goal: z.string().trim().min(1).max(4000),
    preset: z.string().min(1).default("core"),
    mode: z.enum(["free", "manual"]).default("free"),
    focusFiles: z.array(z.string().min(1)).max(20).default([]),
  })
  .strict();

export interface UiServerDeps {
  engine: OrchestratorEngine;
  squads: SquadsConfig;
  models: ModelsConfig;
  adapterFactory?: () => ModelAdapter;
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  });
  res.end(body);
}

function readBody(req: http.IncomingMessage, maxBytes = 16384): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}


function isAllowedLocalOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return true;
  try {
    const parsed = new URL(originHeader);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

function extractRunPatches(detail: { steps: Array<Record<string, unknown>> }): CodePatch[] {
  let latest: CodePatch[] = [];
  for (const step of detail.steps) {
    let handoff = step["handoff"] as { patches?: unknown } | undefined;
    if (!handoff && typeof step["handoff_json"] === "string") {
      try {
        handoff = JSON.parse(step["handoff_json"]) as { patches?: unknown };
      } catch {
        handoff = undefined;
      }
    }
    if (handoff && Array.isArray(handoff.patches) && handoff.patches.length > 0) {
      latest = handoff.patches as CodePatch[];
    }
  }
  return latest;
}

export function createUiServer(store: TeamStore, targetRepo: string, deps?: UiServerDeps): http.Server {
  const presets = deps ? Object.keys(deps.squads.presets) : ["core", "fullstack", "data", "review", "code"];

  let activeRepo = targetRepo;
  let activeStore = store;
  let activeEngine = deps?.engine ?? null;
  let ownsStore = false;
  const toolRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if ((req.method === "POST" || req.method === "PUT") && !isAllowedLocalOrigin(req.headers.origin)) {
      sendJson(res, 403, { error: "Forbidden cross-origin request" });
      return;
    }

    try {
      if (req.method === "GET" && pathname === "/") {
        const html = renderControlPlaneHtml(activeRepo, presets);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
        });
        res.end(html);
        return;
      }

      if (req.method === "GET" && pathname === "/api/projects") {
        sendJson(res, 200, {
          current: { name: path.basename(activeRepo), path: activeRepo },
          projects: listProjectsUnderHome(),
        });
        return;
      }

      if (req.method === "POST" && pathname === "/api/project") {
        const raw = await readBody(req);
        const parsed = SwitchProjectBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid project path payload" });
          return;
        }
        const checked = resolveAllowedProjectDir(parsed.data.path);
        if (!checked.ok) {
          sendJson(res, 400, { error: checked.error });
          return;
        }
        if (checked.absPath !== activeRepo) {
          const dbDir = path.join(checked.absPath, ".ai-team");
          fs.mkdirSync(dbDir, { recursive: true });
          const nextStore = new TeamStore(path.join(dbDir, "team.db"));
          if (ownsStore && typeof activeStore.close === "function") {
            try { activeStore.close(); } catch {}
          }
          activeRepo = checked.absPath;
          activeStore = nextStore;
          ownsStore = true;
          if (deps) {
            activeEngine = new OrchestratorEngine(toolRoot, deps.squads, deps.models, activeStore);
          }
        }
        sendJson(res, 200, {
          ok: true,
          current: { name: path.basename(activeRepo), path: activeRepo },
        });
        return;
      }

      if (req.method === "GET" && pathname === "/api/file") {
        const relPath = url.searchParams.get("path") ?? "";
        const safe = resolveSafeWritePath(activeRepo, relPath, deps?.squads.security.denyPatterns ?? []);
        if (!safe.ok) {
          sendJson(res, 403, { error: safe.error });
          return;
        }
        if (!fs.existsSync(safe.absPath) || !fs.statSync(safe.absPath).isFile()) {
          sendJson(res, 404, { error: "ไม่พบไฟล์ที่ระบุ" });
          return;
        }
        const stat = fs.statSync(safe.absPath);
        if (stat.size > DEFAULT_MAX_WRITE_BYTES) {
          sendJson(res, 413, { error: "ไฟล์มีขนาดใหญ่เกิน 256 KB ไม่สามารถเปิดแก้ไขในตัวแก้ไขเบาได้" });
          return;
        }
        const buf = fs.readFileSync(safe.absPath);
        const sampleLen = Math.min(buf.length, 8192);
        for (let i = 0; i < sampleLen; i += 1) {
          if (buf[i] === 0) {
            sendJson(res, 415, { error: "ไม่สามารถเปิดไฟล์ไบนารีในตัวแก้ไขข้อความได้" });
            return;
          }
        }
        const content = buf.toString("utf8");
        sendJson(res, 200, { path: safe.relPosix, content, bytes: stat.size });
        return;
      }

      if (req.method === "PUT" && pathname === "/api/file") {
        const raw = await readBody(req, DEFAULT_MAX_WRITE_BYTES + 8192);
        const parsed = SaveFileBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid file save payload" });
          return;
        }
        const safe = resolveSafeWritePath(activeRepo, parsed.data.path, deps?.squads.security.denyPatterns ?? []);
        if (!safe.ok) {
          sendJson(res, 403, { error: safe.error });
          return;
        }
        const bytes = Buffer.byteLength(parsed.data.content, "utf8");
        if (bytes > DEFAULT_MAX_WRITE_BYTES) {
          sendJson(res, 413, { error: "ขนาดไฟล์เกินขีดจำกัด 256 KB" });
          return;
        }
        fs.mkdirSync(path.dirname(safe.absPath), { recursive: true });
        fs.writeFileSync(safe.absPath, parsed.data.content, "utf8");
        sendJson(res, 200, { ok: true, path: safe.relPosix, bytes });
        return;
      }

      if (req.method === "GET" && pathname === "/api/files") {
        if (!deps || !activeEngine) {
          sendJson(res, 200, { files: [] });
          return;
        }
        const files = readRepoSnapshot(activeRepo, deps.squads.security);
        sendJson(res, 200, { files });
        return;
      }

      if (req.method === "GET" && pathname === "/api/runs") {
        sendJson(res, 200, { activeRepo, runs: activeStore.listRuns(50) });
        return;
      }

      if (req.method === "POST" && pathname === "/api/runs") {
        if (!deps || !activeEngine) {
          sendJson(res, 503, { error: "Orchestrator engine unavailable" });
          return;
        }
        const raw = await readBody(req);
        const parsed = CreateRunBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid run payload" });
          return;
        }
        const presetSeq = deps.squads.presets[parsed.data.preset];
        if (!presetSeq) {
          sendJson(res, 400, { error: `Unknown preset: ${parsed.data.preset}` });
          return;
        }
        const initialSquad = presetSeq[0] ?? "orchestrator";
        const run = activeStore.createRun(
          activeRepo,
          parsed.data.goal,
          parsed.data.mode as RunMode,
          initialSquad,
          parsed.data.preset,
          parsed.data.focusFiles
        );

        if (parsed.data.mode === "manual") {
          const packPath = activeEngine.packCurrentStep(run.id);
          sendJson(res, 201, { runId: run.id, mode: "manual", packPath });
          return;
        }

        const adapter = deps.adapterFactory
          ? deps.adapterFactory()
          : new GeminiFreeAdapter({
              maxBackoffRetries: deps.models.maxBackoffRetries,
              baseBackoffMs: deps.models.baseBackoffMs,
            });
        void activeEngine.runAutomatic(run.id, adapter).catch(() => {
          activeStore.updateRun(run.id, "blocked", activeStore.getRun(run.id)?.current_squad ?? null);
        });
        sendJson(res, 202, { runId: run.id, mode: "free", status: "running" });
        return;
      }

      const detailMatch = pathname.match(/^\/api\/runs\/([^/]+)$/);
      if (req.method === "GET" && detailMatch && detailMatch[1]) {
        const detail = activeStore.getRunDetail(decodeURIComponent(detailMatch[1]));
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        sendJson(res, 200, detail);
        return;
      }

      const resumeMatch = pathname.match(/^\/api\/runs\/([^/]+)\/resume$/);
      if (req.method === "POST" && resumeMatch && resumeMatch[1]) {
        if (!deps || !activeEngine) {
          sendJson(res, 503, { error: "Orchestrator engine unavailable" });
          return;
        }
        const runId = decodeURIComponent(resumeMatch[1]);
        const run = activeStore.getRun(runId);
        if (!run) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        activeStore.updateRun(runId, "running", run.current_squad);
        const adapter = deps.adapterFactory
          ? deps.adapterFactory()
          : new GeminiFreeAdapter({
              maxBackoffRetries: deps.models.maxBackoffRetries,
              baseBackoffMs: deps.models.baseBackoffMs,
            });
        void activeEngine.runAutomatic(runId, adapter).catch(() => {
          activeStore.updateRun(runId, "blocked", activeStore.getRun(runId)?.current_squad ?? null);
        });
        sendJson(res, 202, { ok: true, runId, status: "running" });
        return;
      }

      const patchesMatch = pathname.match(/^\/api\/runs\/([^/]+)\/patches$/);
      if (req.method === "GET" && patchesMatch && patchesMatch[1]) {
        const runId = decodeURIComponent(patchesMatch[1]);
        const detail = activeStore.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        const preview = previewPatches(activeRepo, patches, deps?.squads.security.denyPatterns ?? []);
        sendJson(res, 200, {
          runId,
          count: patches.length,
          ok: preview.ok,
          items: preview.items.map(({ path, action, reason, ok, error, diff }) => ({
            path,
            action,
            reason,
            ok,
            error,
            diff,
          })),
        });
        return;
      }

      const applyPatchesMatch = pathname.match(/^\/api\/runs\/([^/]+)\/apply-patches$/);
      if (req.method === "POST" && applyPatchesMatch && applyPatchesMatch[1]) {
        const runId = decodeURIComponent(applyPatchesMatch[1]);
        const detail = activeStore.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        if (patches.length === 0) {
          sendJson(res, 400, { error: "No patches found in this run" });
          return;
        }
        const applied = applyPatches(activeRepo, patches, deps?.squads.security.denyPatterns ?? []);
        if (!applied.ok) {
          sendJson(res, 409, { ok: false, error: applied.error });
          return;
        }
        activeStore.decideApproval(runId, "approved", "Applied patches via Studio UI");
        sendJson(res, 200, {
          ok: true,
          appliedCount: applied.appliedCount,
          files: applied.files.map((f) => ({ path: f.path, action: f.action })),
        });
        return;
      }

      const approveMatch = pathname.match(/^\/api\/runs\/([^/]+)\/approve$/);
      if (req.method === "POST" && approveMatch && approveMatch[1]) {
        const raw = await readBody(req);
        const parsed = ApproveBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid approval payload" });
          return;
        }
        const ok = activeStore.decideApproval(decodeURIComponent(approveMatch[1]), parsed.data.decision, parsed.data.note);
        if (!ok) {
          sendJson(res, 404, { error: "No pending approval found" });
          return;
        }
        sendJson(res, 200, { ok: true, decision: parsed.data.decision });
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : "Bad request" });
    }
  });
  server.on("close", () => {
    if (ownsStore && typeof activeStore.close === "function") {
      try { activeStore.close(); } catch {}
    }
  });
  return server;
}
