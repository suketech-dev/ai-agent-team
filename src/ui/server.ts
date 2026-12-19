import { commitGitChanges, getGitDiff, getGitStatus } from "../adapters/git-panel.js";
import { searchRepoFiles } from "../adapters/repo-search.js";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { detectVerifyScripts, runVerifyCommand } from "../adapters/command-runner.js";
import {
  getPatchBackupSummary,
  revertPatches,
  savePatchBackup,
} from "../adapters/patch-backup.js";
import { isBinaryBuffer } from "../adapters/path-guard.js";
import { readRepoSnapshot } from "../adapters/repo-reader.js";
import {
  applyPatches,
  DEFAULT_MAX_WRITE_BYTES,
  previewPatches,
  resolveSafeWritePath,
} from "../adapters/repo-writer.js";
import type { RunMode, TeamStore } from "../store/db.js";
import {
  ApproveBodySchema,
  CreateRunBodySchema,
  extractRunPatches,
  isAllowedLocalOrigin,
  readBody,
  CreateFileBodySchema,
  GitCommitBodySchema,
  RenameFileBodySchema,
  SaveFileBodySchema,
  sendHtml,
  sendJson,
  SwitchProjectBodySchema,
  VerifyBodySchema,
} from "./http-utils.js";
import { renderControlPlaneHtml } from "./studio-html.js";
import {
  listProjectsUnderHome,
  WorkspaceManager,
  type WorkspaceDeps,
} from "./workspace-manager.js";

export type UiServerDeps = WorkspaceDeps;

function safeParseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw || "{}") };
  } catch {
    return { ok: false };
  }
}

function pathExistsNoFollow(targetPath: string): boolean {
  try {
    fs.lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}

function readShortTextFile(filePath: string, maxBytes = 4096): string | null {
  try {
    const st = fs.lstatSync(filePath);
    if (!st.isFile() || st.size > maxBytes) return null;
    return fs.readFileSync(filePath, "utf8").trim();
  } catch {
    return null;
  }
}

export function createUiServer(store: TeamStore, targetRepo: string, deps?: UiServerDeps): http.Server {
  const presets = deps ? Object.keys(deps.squads.presets) : ["core", "fullstack", "data", "review", "code"];
  const toolRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const workspace = new WorkspaceManager(store, targetRepo, toolRoot, deps);
  let verifyInFlight = false;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if ((req.method === "POST" || req.method === "PUT" || req.method === "PATCH" || req.method === "DELETE") && !isAllowedLocalOrigin(req.headers.origin)) {
      sendJson(res, 403, { error: "Forbidden cross-origin request" });
      return;
    }

    try {
      if (req.method === "GET" && pathname === "/") {
        sendHtml(res, renderControlPlaneHtml(workspace.repo, presets));
        return;
      }

      if (req.method === "GET" && pathname === "/api/projects") {
        sendJson(res, 200, {
          current: workspace.current,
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
        const switched = workspace.switchProject(parsed.data.path);
        if (!switched.ok) {
          sendJson(res, 400, { error: switched.error });
          return;
        }
        sendJson(res, 200, { ok: true, current: switched.current });
        return;
      }

      if (req.method === "GET" && pathname === "/api/verify/scripts") {
        sendJson(res, 200, { scripts: detectVerifyScripts(workspace.repo) });
        return;
      }

      if (req.method === "POST" && pathname === "/api/verify") {
        const raw = await readBody(req);
        const parsed = VerifyBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "อนุญาตเฉพาะคำสั่ง typecheck, test หรือ build เท่านั้น" });
          return;
        }
        if (verifyInFlight) {
          sendJson(res, 409, { ok: false, error: "กำลังรันคำสั่งตรวจสอบอยู่ กรุณารอให้เสร็จก่อน" });
          return;
        }
        verifyInFlight = true;
        try {
          const result = await runVerifyCommand(workspace.repo, parsed.data.action);
          sendJson(res, 200, result);
        } finally {
          verifyInFlight = false;
        }
        return;
      }

      if (req.method === "GET" && pathname === "/api/file") {
        const relPath = url.searchParams.get("path") ?? "";
        const safe = resolveSafeWritePath(workspace.repo, relPath, workspace.denyPatterns);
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
        if (isBinaryBuffer(buf)) {
          sendJson(res, 415, { error: "ไม่สามารถเปิดไฟล์ไบนารีในตัวแก้ไขข้อความได้" });
          return;
        }
        sendJson(res, 200, { path: safe.relPosix, content: buf.toString("utf8"), bytes: stat.size });
        return;
      }

      if (req.method === "PUT" && pathname === "/api/file") {
        const raw = await readBody(req, DEFAULT_MAX_WRITE_BYTES + 8192);
        const parsed = SaveFileBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid file save payload" });
          return;
        }
        const safe = resolveSafeWritePath(workspace.repo, parsed.data.path, workspace.denyPatterns);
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

      if (req.method === "GET" && pathname === "/api/workspace/status") {
        let branch: string | null = null;
        try {
          const gitPath = path.join(workspace.repo, ".git");
          const gitStat = fs.lstatSync(gitPath);
          let headPath: string | null = null;

          if (gitStat.isDirectory()) {
            headPath = path.join(gitPath, "HEAD");
          } else if (gitStat.isFile()) {
            const ptr = readShortTextFile(gitPath);
            const m = ptr?.match(/^gitdir:\s*(.+)$/i);
            if (m?.[1]) {
              headPath = path.resolve(workspace.repo, m[1].trim(), "HEAD");
            }
          }

          if (headPath) {
            const head = readShortTextFile(headPath);
            if (head?.startsWith("ref: refs/heads/")) {
              branch = head.slice("ref: refs/heads/".length).trim() || null;
            } else if (head) {
              branch = head.slice(0, 7);
            }
          }
        } catch {
          branch = null;
        }
        sendJson(res, 200, { repo: workspace.repo, branch });
        return;
      }

      if (req.method === "POST" && pathname === "/api/file") {
        const raw = await readBody(req, 320 * 1024);
        const json = safeParseJson(raw);
        if (!json.ok) {
          sendJson(res, 400, { error: "Invalid JSON payload" });
          return;
        }
        const parsed = CreateFileBodySchema.safeParse(json.value);
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid create file payload" });
          return;
        }
        const safe = resolveSafeWritePath(workspace.repo, parsed.data.path);
        if (!safe.ok) {
          sendJson(res, 403, { error: safe.error });
          return;
        }
        const bytes = Buffer.byteLength(parsed.data.content, "utf8");
        if (bytes > 262144) {
          sendJson(res, 413, { error: "ขนาดไฟล์เกินขีดจำกัด 256 KB" });
          return;
        }
        if (pathExistsNoFollow(safe.absPath)) {
          sendJson(res, 409, { error: "มีไฟล์นี้อยู่แล้วในโปรเจกต์" });
          return;
        }
        fs.mkdirSync(path.dirname(safe.absPath), { recursive: true });
        try {
          fs.writeFileSync(safe.absPath, parsed.data.content, { encoding: "utf8", flag: "wx" });
        } catch (err) {
          if ((err as NodeJS.ErrnoException)?.code === "EEXIST") {
            sendJson(res, 409, { error: "มีไฟล์นี้อยู่แล้วในโปรเจกต์" });
            return;
          }
          throw err;
        }
        sendJson(res, 201, { ok: true, path: safe.relPosix, bytes });
        return;
      }

      if (req.method === "PATCH" && pathname === "/api/file") {
        const raw = await readBody(req, 16 * 1024);
        const json = safeParseJson(raw);
        if (!json.ok) {
          sendJson(res, 400, { error: "Invalid JSON payload" });
          return;
        }
        const parsed = RenameFileBodySchema.safeParse(json.value);
        if (!parsed.success) {
          sendJson(res, 400, { error: "Invalid rename file payload" });
          return;
        }
        const fromSafe = resolveSafeWritePath(workspace.repo, parsed.data.fromPath);
        if (!fromSafe.ok) {
          sendJson(res, 403, { error: fromSafe.error });
          return;
        }
        const toSafe = resolveSafeWritePath(workspace.repo, parsed.data.toPath);
        if (!toSafe.ok) {
          sendJson(res, 403, { error: toSafe.error });
          return;
        }
        if (fromSafe.relPosix === toSafe.relPosix) {
          sendJson(res, 400, { error: "ชื่อไฟล์ใหม่ต้องไม่ซ้ำกับชื่อเดิม" });
          return;
        }
        let fromIsFile = false;
        try {
          fromIsFile = fs.lstatSync(fromSafe.absPath).isFile();
        } catch {
          fromIsFile = false;
        }
        if (!fromIsFile) {
          sendJson(res, 404, { error: "ไม่พบไฟล์ต้นทางที่ต้องการเปลี่ยนชื่อ" });
          return;
        }
        const isCaseOnlyRename =
          fromSafe.absPath.toLowerCase() === toSafe.absPath.toLowerCase() &&
          fromSafe.absPath !== toSafe.absPath;
        if (!isCaseOnlyRename && pathExistsNoFollow(toSafe.absPath)) {
          sendJson(res, 409, { error: "มีไฟล์ปลายทางชื่อนี้อยู่แล้ว" });
          return;
        }
        fs.mkdirSync(path.dirname(toSafe.absPath), { recursive: true });
        fs.renameSync(fromSafe.absPath, toSafe.absPath);
        sendJson(res, 200, { ok: true, fromPath: fromSafe.relPosix, toPath: toSafe.relPosix });
        return;
      }

      if (req.method === "DELETE" && pathname === "/api/file") {
        let reqPath = url.searchParams.get("path") || "";
        if (!reqPath) {
          const raw = await readBody(req, 16 * 1024);
          if (raw) {
            const json = safeParseJson(raw);
            if (!json.ok || !json.value || typeof json.value !== "object") {
              sendJson(res, 400, { error: "Invalid JSON payload" });
              return;
            }
            const bodyObj = json.value as { path?: unknown };
            if (typeof bodyObj.path === "string") reqPath = bodyObj.path;
          }
        }
        const trimmedPath = reqPath.trim();
        if (!trimmedPath || trimmedPath.length > 300) {
          sendJson(res, 400, { error: "Invalid file path" });
          return;
        }
        const safe = resolveSafeWritePath(workspace.repo, trimmedPath);
        if (!safe.ok) {
          sendJson(res, 403, { error: safe.error });
          return;
        }
        let targetIsFile = false;
        try {
          targetIsFile = fs.lstatSync(safe.absPath).isFile();
        } catch {
          targetIsFile = false;
        }
        if (!targetIsFile) {
          sendJson(res, 404, { error: "ไม่พบไฟล์ที่ต้องการลบ" });
          return;
        }
        fs.unlinkSync(safe.absPath);
        sendJson(res, 200, { ok: true, path: safe.relPosix });
        return;
      }

      if (req.method === "GET" && pathname === "/api/git/status") {
        const status = await getGitStatus(workspace.repo);
        sendJson(res, 200, status);
        return;
      }

      if (req.method === "GET" && pathname === "/api/git/diff") {
        const relPath = url.searchParams.get("path") || undefined;
        const diffRes = await getGitDiff(workspace.repo, relPath);
        if (!diffRes.ok) {
          sendJson(res, diffRes.statusCode ?? 400, { error: diffRes.error || "ไม่สามารถดึง git diff ได้" });
          return;
        }
        sendJson(res, 200, diffRes);
        return;
      }

      if (req.method === "POST" && pathname === "/api/git/commit") {
        const raw = await readBody(req, 32 * 1024);
        const parsed = GitCommitBodySchema.safeParse(JSON.parse(raw || "{}"));
        if (!parsed.success) {
          sendJson(res, 400, { error: "กรุณาระบุข้อความ Commit (1–200 ตัวอักษร)" });
          return;
        }
        const commitRes = await commitGitChanges(workspace.repo, parsed.data.message, parsed.data.files);
        if (!commitRes.ok) {
          sendJson(res, commitRes.statusCode ?? 409, { ok: false, error: commitRes.error });
          return;
        }
        sendJson(res, 200, commitRes);
        return;
      }

      if (req.method === "GET" && pathname === "/api/search") {
        const q = (url.searchParams.get("q") || "").trim();
        if (!q || q.length > 120) {
          sendJson(res, 400, { error: "กรุณาระบุคำค้นหา 1–120 ตัวอักษร" });
          return;
        }
        const caseSensitive = url.searchParams.get("case") === "1";
        const rawLimit = Number(url.searchParams.get("limit") || "60");
        const maxMatches = Number.isFinite(rawLimit) ? Math.max(1, Math.min(100, rawLimit)) : 60;
        const result = searchRepoFiles(workspace.repo, q, { caseSensitive, maxMatches });
        sendJson(res, 200, result);
        return;
      }

      if (req.method === "GET" && pathname === "/api/files") {
        if (!deps || !workspace.engine) {
          sendJson(res, 200, { files: [] });
          return;
        }
        const files = readRepoSnapshot(workspace.repo, deps.squads.security);
        sendJson(res, 200, { files });
        return;
      }

      if (req.method === "GET" && pathname === "/api/runs") {
        sendJson(res, 200, { activeRepo: workspace.repo, runs: workspace.store.listRuns(50) });
        return;
      }

      if (req.method === "POST" && pathname === "/api/runs") {
        if (!deps || !workspace.engine) {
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
        const runStore = workspace.store;
        const runEngine = workspace.engine;
        const initialSquad = presetSeq[0] ?? "orchestrator";
        const run = runStore.createRun(
          workspace.repo,
          parsed.data.goal,
          parsed.data.mode as RunMode,
          initialSquad,
          parsed.data.preset,
          parsed.data.focusFiles
        );

        if (parsed.data.mode === "manual") {
          const packPath = runEngine.packCurrentStep(run.id);
          sendJson(res, 201, { runId: run.id, mode: "manual", packPath });
          return;
        }

        const adapter = workspace.createAdapter();
        void runEngine.runAutomatic(run.id, adapter).catch(() => {
          runStore.updateRun(run.id, "blocked", runStore.getRun(run.id)?.current_squad ?? null);
        });
        sendJson(res, 202, { runId: run.id, mode: "free", status: "running" });
        return;
      }

      const detailMatch = pathname.match(/^\/api\/runs\/([^/]+)$/);
      if (req.method === "GET" && detailMatch && detailMatch[1]) {
        const detail = workspace.store.getRunDetail(decodeURIComponent(detailMatch[1]));
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        sendJson(res, 200, detail);
        return;
      }

      const resumeMatch = pathname.match(/^\/api\/runs\/([^/]+)\/resume$/);
      if (req.method === "POST" && resumeMatch && resumeMatch[1]) {
        if (!deps || !workspace.engine) {
          sendJson(res, 503, { error: "Orchestrator engine unavailable" });
          return;
        }
        const runId = decodeURIComponent(resumeMatch[1]);
        const runStore = workspace.store;
        const runEngine = workspace.engine;
        const run = runStore.getRun(runId);
        if (!run) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        runStore.updateRun(runId, "running", run.current_squad);
        const adapter = workspace.createAdapter();
        void runEngine.runAutomatic(runId, adapter).catch(() => {
          runStore.updateRun(runId, "blocked", runStore.getRun(runId)?.current_squad ?? null);
        });
        sendJson(res, 202, { ok: true, runId, status: "running" });
        return;
      }

      const patchesMatch = pathname.match(/^\/api\/runs\/([^/]+)\/patches$/);
      if (req.method === "GET" && patchesMatch && patchesMatch[1]) {
        const runId = decodeURIComponent(patchesMatch[1]);
        const detail = workspace.store.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        const preview = previewPatches(workspace.repo, patches, workspace.denyPatterns);
        const backup = getPatchBackupSummary(workspace.repo, runId);
        sendJson(res, 200, {
          runId,
          count: patches.length,
          ok: preview.ok,
          backup,
          items: preview.items.map(({ path: p, action, reason, ok, error, diff }) => ({
            path: p,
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
        const detail = workspace.store.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        if (patches.length === 0) {
          sendJson(res, 400, { error: "No patches found in this run" });
          return;
        }
        const applied = applyPatches(workspace.repo, patches, workspace.denyPatterns);
        if (!applied.ok) {
          sendJson(res, 409, { ok: false, error: applied.error });
          return;
        }
        savePatchBackup(workspace.repo, runId, applied.files);
        workspace.store.decideApproval(runId, "approved", "Applied patches via Studio UI");
        sendJson(res, 200, {
          ok: true,
          appliedCount: applied.appliedCount,
          canRevert: true,
          files: applied.files.map((f) => ({ path: f.path, action: f.action })),
        });
        return;
      }

      const revertPatchesMatch = pathname.match(/^\/api\/runs\/([^/]+)\/revert-patches$/);
      if (req.method === "POST" && revertPatchesMatch && revertPatchesMatch[1]) {
        const runId = decodeURIComponent(revertPatchesMatch[1]);
        const reverted = revertPatches(workspace.repo, runId, workspace.denyPatterns);
        if (!reverted.ok) {
          sendJson(res, reverted.statusCode ?? 409, { ok: false, error: reverted.error });
          return;
        }
        sendJson(res, 200, {
          ok: true,
          revertedCount: reverted.revertedCount,
          files: reverted.files,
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
        const ok = workspace.store.decideApproval(
          decodeURIComponent(approveMatch[1]),
          parsed.data.decision,
          parsed.data.note
        );
        if (!ok) {
          sendJson(res, 404, { error: "No pending approval found" });
          return;
        }
        sendJson(res, 200, { ok: true, decision: parsed.data.decision });
        return;
      }

      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Bad request";
      sendJson(res, msg === "Payload too large" ? 413 : 400, { error: msg });
    }
  });

  server.on("close", () => {
    workspace.close();
  });

  return server;
}
