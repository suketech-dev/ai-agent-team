import { applyPatches, previewPatches } from "../adapters/repo-writer.js";
import type { CodePatch } from "../contracts/handoff.js";
import http from "node:http";
import { z } from "zod";
import type { ModelsConfig, SquadsConfig } from "../config.js";
import { GeminiFreeAdapter } from "../adapters/gemini-free.js";
import { readRepoSnapshot } from "../adapters/repo-reader.js";
import type { ModelAdapter } from "../adapters/types.js";
import type { OrchestratorEngine } from "../orchestrator/engine.js";
import type { RunMode, TeamStore } from "../store/db.js";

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

function renderControlPlaneHtml(targetRepo: string, presets: string[]): string {
  const safeRepo = targetRepo.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const presetOptions = presets
    .map((p) => `<option value="${p}">${p}</option>`)
    .join("");

  return `<!doctype html>
<html lang="th" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Agent Team — Studio</title>
  <style>
    :root {
      --yaru-aubergine: #2c001e;
      --yaru-aubergine-deep: #180010;
      --yaru-orange: #e95420;
      --yaru-orange-hover: #f36a39;
      --bg: #111115;
      --surface: #1a1a20;
      --surface-alt: #23232b;
      --border: #30303a;
      --text: #f3f3f6;
      --muted: #9b9ba8;
      --ok: #2ecc71;
      --warn: #f59e0b;
      --err: #ef4444;
    }
    [data-theme="light"] {
      --bg: #f6f5f4;
      --surface: #ffffff;
      --surface-alt: #efeeec;
      --border: #d8d6d2;
      --text: #1c1c22;
      --muted: #60606c;
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; margin: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg); color: var(--text);
      display: grid; grid-template-columns: 64px 290px 1fr; overflow: hidden;
    }
    .dock {
      background: linear-gradient(180deg, var(--yaru-aubergine), var(--yaru-aubergine-deep));
      display: flex; flex-direction: column; align-items: center; padding: 14px 8px; gap: 10px;
      border-right: 1px solid rgba(255,255,255,0.08);
    }
    .dock-logo {
      width: 40px; height: 40px; border-radius: 10px; background: var(--yaru-orange);
      color: #fff; font-weight: 800; display: grid; place-items: center; font-size: 15px;
    }
    .dock-btn {
      width: 40px; height: 40px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.06); color: #fff; cursor: pointer; font-size: 15px;
    }
    .dock-btn:hover { background: rgba(233,84,32,0.38); }
    button:focus-visible, textarea:focus-visible, select:focus-visible {
      outline: 2px solid var(--yaru-orange); outline-offset: 2px;
    }
    .sidebar {
      background: var(--surface); border-right: 1px solid var(--border);
      display: flex; flex-direction: column; height: 100vh; overflow: hidden;
    }
    .sidebar-head { padding: 14px; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 8px; }
    .head-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .sidebar-head h1 { margin: 0; font-size: 14px; font-weight: 700; }
    .repo-path { font-size: 11px; color: var(--muted); word-break: break-all; }
    .new-btn {
      width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--yaru-orange);
      background: rgba(233,84,32,0.14); color: var(--text); font-weight: 600; font-size: 12px; cursor: pointer;
    }
    .new-btn:hover { background: var(--yaru-orange); color: #fff; }
    .run-list { overflow-y: auto; flex: 1; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
    .run-item {
      width: 100%; text-align: left; padding: 9px 10px; border-radius: 8px;
      border: 1px solid transparent; background: transparent; color: var(--text); cursor: pointer;
    }
    .run-item:hover { background: var(--surface-alt); }
    .run-item.active { background: var(--surface-alt); border-color: var(--yaru-orange); }
    .run-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11px; color: var(--muted); }
    .run-goal { font-size: 13px; font-weight: 500; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .badge {
      padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700;
      background: var(--border); color: var(--text); text-transform: uppercase;
    }
    .badge.completed, .badge.approved { background: rgba(46,204,113,0.18); color: var(--ok); }
    .badge.running { background: rgba(233,84,32,0.22); color: var(--yaru-orange); }
    .badge.awaiting_approval { background: rgba(245,158,11,0.22); color: var(--warn); }
    .badge.blocked, .badge.rejected { background: rgba(239,68,68,0.22); color: var(--err); }

    .workspace { display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
    .thread { flex: 1; overflow-y: auto; padding: 24px 28px; display: flex; flex-direction: column; gap: 14px; max-width: 960px; width: 100%; margin: 0 auto; }
    .empty-hero { margin: auto; text-align: center; max-width: 520px; }
    .empty-hero h2 { margin: 0 0 8px; font-size: 22px; }
    .empty-hero p { margin: 0; color: var(--muted); font-size: 14px; line-height: 1.5; }
    .user-bubble {
      align-self: flex-end; background: var(--surface-alt); border: 1px solid var(--border);
      border-radius: 14px 14px 4px 14px; padding: 12px 16px; max-width: 82%;
    }
    .user-meta { font-size: 11px; color: var(--muted); margin-top: 6px; display: flex; gap: 8px; flex-wrap: wrap; }
    .agent-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      padding: 14px 16px;
    }
    .agent-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    .squad-tag { font-weight: 700; font-size: 13px; color: var(--yaru-orange); letter-spacing: 0.3px; }
    .agent-meta { font-size: 11px; color: var(--muted); }
    .agent-summary { font-size: 14px; line-height: 1.55; margin: 6px 0; white-space: pre-wrap; }
    .agent-list { font-size: 12px; color: var(--muted); margin: 6px 0 0; padding-left: 18px; }
    details { margin-top: 8px; }
    summary { font-size: 12px; color: var(--muted); cursor: pointer; }
    pre {
      background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 10px; overflow-x: auto; font-size: 12px; margin: 8px 0 0;
    }
    .thinking-card {
      border: 1px dashed var(--yaru-orange); border-radius: 12px; padding: 12px 16px;
      color: var(--yaru-orange); font-size: 13px; display: flex; align-items: center; gap: 10px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--yaru-orange); animation: pulse 1s infinite; }
    @keyframes pulse { 0%,100% { opacity: 0.3; } 50% { opacity: 1; } }
    .action-bar {
      display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
      padding: 10px 14px; border-radius: 10px; border: 1px solid var(--warn); background: rgba(245,158,11,0.08);
    }
    .composer-wrap {
      border-top: 1px solid var(--border); background: var(--surface);
      padding: 12px 20px 16px;
    }
    .composer {
      max-width: 920px; margin: 0 auto; background: var(--surface-alt);
      border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px;
      display: flex; flex-direction: column; gap: 8px;
    }
    .composer textarea {
      width: 100%; border: none; background: transparent; color: var(--text);
      font-family: inherit; font-size: 14px; resize: none; min-height: 44px; max-height: 160px; outline: none;
    }
    .composer-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .controls { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    select, .chip-btn {
      background: var(--surface); color: var(--text); border: 1px solid var(--border);
      border-radius: 7px; padding: 5px 8px; font-size: 12px; cursor: pointer;
    }
    .btn-primary {
      background: var(--yaru-orange); color: #fff; border: none; padding: 7px 14px;
      border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer;
    }
    .btn-primary:hover { background: var(--yaru-orange-hover); }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-danger {
      background: transparent; color: var(--err); border: 1px solid var(--err);
      padding: 6px 12px; border-radius: 8px; font-weight: 600; font-size: 12px; cursor: pointer;
    }
    .file-chips { display: flex; gap: 6px; flex-wrap: wrap; }
    .file-chip {
      font-size: 11px; padding: 3px 8px; border-radius: 999px;
      background: rgba(233,84,32,0.18); color: var(--text); display: inline-flex; gap: 5px; align-items: center;
    }
    .file-chip button { background: none; border: none; color: var(--muted); cursor: pointer; padding: 0; font-size: 12px; }
    .file-picker {
      display: none; max-height: 160px; overflow-y: auto; border-top: 1px solid var(--border);
      padding-top: 8px; gap: 4px; flex-wrap: wrap;
    }
    .file-picker.open { display: flex; }
    .file-opt {
      font-size: 11px; padding: 4px 8px; border-radius: 6px; border: 1px solid var(--border);
      background: var(--surface); color: var(--text); cursor: pointer;
    }
    .file-opt.selected { border-color: var(--yaru-orange); background: rgba(233,84,32,0.18); }
    @media (max-width: 900px) {
      body { grid-template-columns: 52px 1fr; }
      .sidebar { display: none; }
    }
  
    .patch-card { margin-top: 14px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); overflow: hidden; }
    .patch-card-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-bottom: 1px solid var(--border); font-weight: 600; font-size: 13px; }
    .patch-item { border-bottom: 1px solid var(--border); padding: 10px 14px; }
    .patch-item:last-child { border-bottom: none; }
    .patch-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12px; margin-bottom: 6px; }
    .patch-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 999px; background: rgba(233, 84, 32, 0.16); color: #e95420; }
    .patch-err { color: #f87171; font-size: 12px; margin-top: 4px; }
    .diff-box { margin: 6px 0 0; padding: 8px 10px; border-radius: 8px; background: rgba(0,0,0,0.28); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.45; overflow-x: auto; white-space: pre; }
    .diff-add { color: #4ade80; display: block; }
    .diff-del { color: #f87171; display: block; }
    .diff-ctx { opacity: 0.72; display: block; }
    .patch-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; background: rgba(233, 84, 32, 0.06); }
    .btn-apply { background: #e95420; color: #fff; border: none; border-radius: 8px; padding: 7px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
    .btn-apply:disabled { opacity: 0.45; cursor: not-allowed; }

  </style>
</head>
<body>
  <nav class="dock" aria-label="Studio Dock">
    <div class="dock-logo" title="AI Agent Team Studio">AT</div>
    <button class="dock-btn" id="newDockBtn" title="New Task" aria-label="New Task">＋</button>
    <button class="dock-btn" id="refreshBtn" title="Refresh" aria-label="Refresh">↻</button>
    <button class="dock-btn" id="themeBtn" title="Light/Dark Theme" aria-label="Toggle Theme">◐</button>
  </nav>

  <aside class="sidebar" aria-label="Threads">
    <div class="sidebar-head">
      <div class="head-row">
        <h1>AI Agent Team</h1>
        <span class="badge">v2</span>
      </div>
      <div class="repo-path">${safeRepo}</div>
      <button class="new-btn" id="newBtn">+ New Agent Task</button>
    </div>
    <div class="run-list" id="runList"></div>
  </aside>

  <section class="workspace">
    <main class="thread" id="thread" aria-live="polite"></main>
    <div class="composer-wrap">
      <div class="composer">
        <div class="file-chips" id="fileChips"></div>
        <textarea id="goalInput" placeholder="สั่งงานทีม AI Agent ได้เลย เช่น รีวิวโค้ดระบบ auth หรือ ออกแบบหน้า dashboard... (Enter เพื่อส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"></textarea>
        <div class="file-picker" id="filePicker"></div>
        <div class="composer-bar">
          <div class="controls">
            <select id="presetSelect" aria-label="Workflow Preset">${presetOptions}</select>
            <select id="modeSelect" aria-label="Execution Mode">
              <option value="free">mode: free (\$0 API)</option>
              <option value="manual">mode: manual (AI Pro)</option>
            </select>
            <button type="button" class="chip-btn" id="filesBtn">+ Files</button>
          </div>
          <button type="button" class="btn-primary" id="sendBtn">Run Squads ↵</button>
        </div>
      </div>
    </div>
  </section>

  <script>
    const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    let activeId = null;
    let pollTimer = null;
    let selectedFiles = [];
    let repoFiles = [];

    const savedTheme = localStorage.getItem("aat_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    document.getElementById("themeBtn").onclick = () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("aat_theme", next);
    };

    function renderSelectedChips() {
      const box = document.getElementById("fileChips");
      box.innerHTML = selectedFiles.map((f) => \`
        <span class="file-chip">\${esc(f)} <button type="button" data-rm="\${esc(f)}">×</button></span>
      \`).join("");
      box.querySelectorAll("button").forEach((b) => {
        b.onclick = () => {
          selectedFiles = selectedFiles.filter((x) => x !== b.dataset.rm);
          renderSelectedChips();
          renderFilePicker();
        };
      });
    }

    function renderFilePicker() {
      const picker = document.getElementById("filePicker");
      picker.innerHTML = repoFiles.slice(0, 60).map((f) => \`
        <button type="button" class="file-opt \${selectedFiles.includes(f.relativePath) ? "selected" : ""}" data-path="\${esc(f.relativePath)}">
          \${esc(f.relativePath)}
        </button>
      \`).join("");
      picker.querySelectorAll(".file-opt").forEach((b) => {
        b.onclick = () => {
          const p = b.dataset.path;
          selectedFiles = selectedFiles.includes(p) ? selectedFiles.filter((x) => x !== p) : [...selectedFiles, p];
          renderSelectedChips();
          renderFilePicker();
        };
      });
    }

    document.getElementById("filesBtn").onclick = async () => {
      const picker = document.getElementById("filePicker");
      if (!repoFiles.length) {
        const res = await fetch("/api/files");
        const data = await res.json();
        repoFiles = data.files || [];
        renderFilePicker();
      }
      picker.classList.toggle("open");
    };

    function showEmptyHero() {
      activeId = null;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      document.getElementById("thread").innerHTML = \`
        <div class="empty-hero">
          <h2>AI Agent Team Studio</h2>
          <p>พิมพ์โจทย์ด้านล่าง เลือก Preset (<code>core</code>, <code>fullstack</code>, <code>data</code>, <code>review</code>) และแนบไฟล์โค้ดที่ต้องการ แล้วดูแต่ละ Squad ทำงานส่งไม้ต่อกันแบบเรียลไทม์</p>
        </div>
      \`;
      document.getElementById("goalInput").focus();
      loadRuns(false);
    }

    document.getElementById("newBtn").onclick = showEmptyHero;
    document.getElementById("newDockBtn").onclick = showEmptyHero;

    async function loadRuns(autoSelect = true) {
      const res = await fetch("/api/runs");
      const data = await res.json();
      const list = document.getElementById("runList");
      if (!data.runs.length) {
        list.innerHTML = '<div style="padding:12px;color:var(--muted);font-size:12px">ยังไม่มีประวัติ Run</div>';
        if (autoSelect) showEmptyHero();
        return;
      }
      if (autoSelect && !activeId) activeId = data.runs[0].id;
      list.innerHTML = data.runs.map((r) => \`
        <button class="run-item \${r.id === activeId ? "active" : ""}" data-id="\${esc(r.id)}">
          <div class="run-top">
            <span>\${esc(r.preset || "core")} · \${esc(r.mode)}</span>
            <span class="badge \${esc(r.status)}">\${esc(r.status)}</span>
          </div>
          <div class="run-goal">\${esc(r.goal)}</div>
        </button>
      \`).join("");
      list.querySelectorAll(".run-item").forEach((btn) => {
        btn.onclick = () => { activeId = btn.dataset.id; loadRuns(false); loadDetail(activeId); };
      });
      if (activeId) loadDetail(activeId);
    }

    async function loadDetail(runId) {
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      const res = await fetch("/api/runs/" + encodeURIComponent(runId));
      if (!res.ok) return;
      const d = await res.json();
      const r = d.run;
      let focus = [];
      try { focus = JSON.parse(r.focus_files || "[]"); } catch {}

      const stepsHtml = d.steps.map((s) => \`
        <div class="agent-card">
          <div class="agent-head">
            <span class="squad-tag">● \${esc(s.squad.toUpperCase())}</span>
            <span class="agent-meta">\${esc(s.model)} · \${s.input_tokens}/\${s.output_tokens} tok · \${s.duration_ms}ms</span>
          </div>
          <div class="agent-summary">\${esc(s.handoff.summary)}</div>
          \${s.handoff.assumptions?.length ? \`<ul class="agent-list"><li><strong>Assumptions:</strong> \${esc(s.handoff.assumptions.join(" · "))}</li></ul>\` : ""}
          \${s.handoff.blockers?.length ? \`<ul class="agent-list"><li style="color:var(--warn)"><strong>Blockers:</strong> \${esc(s.handoff.blockers.join(" · "))}</li></ul>\` : ""}
          <details>
            <summary>Inspect Handoff JSON</summary>
            <pre>\${esc(JSON.stringify(s.handoff, null, 2))}</pre>
          </details>
        </div>
      \`).join("");

      const liveBar = r.status === "running" && r.mode === "free" ? \`
        <div class="thinking-card"><span class="dot"></span> <strong>\${esc(r.current_squad || "squad")}</strong> กำลังทำงาน...</div>
      \` : "";

      const approvalBar = d.pendingApprovals > 0 ? \`
        <div class="action-bar">
          <strong>HITL Approval Required:</strong>
          <button class="btn-primary" id="approveBtn">Approve</button>
          <button class="btn-danger" id="rejectBtn">Reject</button>
        </div>
      \` : "";

      const resumeBar = (r.status === "blocked" || (r.status === "running" && r.mode === "free" && !pollTimer)) && r.status === "blocked" ? \`
        <div class="action-bar">
          <strong>Run blocked at \${esc(r.current_squad || "")}</strong>
          <button class="btn-primary" id="resumeBtn">Resume Run</button>
        </div>
      \` : "";

      const thread = document.getElementById("thread");
      thread.innerHTML = \`
        <div class="user-bubble">
          <div>\${esc(r.goal)}</div>
          <div class="user-meta">
            <span>\${esc(r.id)}</span>
            <span>preset: \${esc(r.preset)}</span>
            <span>mode: \${esc(r.mode)}</span>
            \${focus.length ? \`<span>files: \${esc(focus.join(", "))}</span>\` : ""}
            <span>tokens: \${d.totalInputTokens} in / \${d.totalOutputTokens} out</span>
          </div>
        </div>
        \${stepsHtml}
        <div id="patchPanel"></div>
        \${liveBar}
        \${approvalBar}
        \${resumeBar}
      \`;

      const decide = async (decision) => {
        await fetch("/api/runs/" + encodeURIComponent(runId) + "/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, note: "Decided via Studio UI" }),
        });
        loadRuns(false);
      };
      const approveBtn = document.getElementById("approveBtn");
      const rejectBtn = document.getElementById("rejectBtn");
      const resumeBtn = document.getElementById("resumeBtn");
      if (approveBtn) approveBtn.onclick = () => decide("approved");
      if (rejectBtn) rejectBtn.onclick = () => decide("rejected");
      if (resumeBtn) {
        resumeBtn.onclick = async () => {
          await fetch("/api/runs/" + encodeURIComponent(runId) + "/resume", { method: "POST" });
          loadDetail(runId);
        };
      }

      (async () => {
        const panel = document.getElementById("patchPanel");
        if (!panel) return;
        try {
          const pr = await fetch("/api/runs/" + encodeURIComponent(runId) + "/patches");
          if (!pr.ok) return;
          const pd = await pr.json();
          if (!pd.count) return;
          const renderDiff = (diffText) => (diffText || "").split(String.fromCharCode(10)).map((line) => {
            const cls = line.startsWith("+ ") ? "diff-add" : line.startsWith("- ") ? "diff-del" : "diff-ctx";
            return '<span class="' + cls + '">' + esc(line) + '</span>';
          }).join("");
          const itemsHtml = pd.items.map((it) => {
            const body = it.error
              ? '<div class="patch-err">Error: ' + esc(it.error) + '</div>'
              : '<div class="diff-box">' + renderDiff(it.diff) + '</div>';
            return '<div class="patch-item"><div class="patch-meta"><span class="patch-badge">' + esc(it.action) + '</span><code>' + esc(it.path) + '</code><span> - ' + esc(it.reason) + '</span></div>' + body + '</div>';
          }).join("");
          const badge = pd.ok ? "Ready to Apply" : "Validation Error";
          const disabledAttr = pd.ok ? "" : " disabled";
          panel.innerHTML =
            '<div class="patch-card">' +
            '<div class="patch-card-head"><span>Code Changes (' + pd.count + ' files)</span><span>' + badge + '</span></div>' +
            itemsHtml +
            '<div class="patch-actions"><span id="patchStatus" style="font-size:12px;opacity:0.85;">ตรวจ Diff ก่อนกดเขียนลงไฟล์จริง</span>' +
            '<button id="applyPatchesBtn" class="btn-apply"' + disabledAttr + '>Apply Patches (' + pd.count + ')</button></div></div>';
          const applyBtn = document.getElementById("applyPatchesBtn");
          const statusEl = document.getElementById("patchStatus");
          if (applyBtn) {
            applyBtn.onclick = async () => {
              applyBtn.disabled = true;
              if (statusEl) statusEl.textContent = "กำลังเขียนไฟล์ลงโปรเจกต์...";
              const ar = await fetch("/api/runs/" + encodeURIComponent(runId) + "/apply-patches", { method: "POST" });
              const ad = await ar.json();
              if (ar.ok && ad.ok) {
                if (statusEl) statusEl.textContent = "เขียนไฟล์สำเร็จ " + ad.appliedCount + " ไฟล์แล้ว";
                loadRuns(false);
              } else {
                if (statusEl) statusEl.textContent = "ไม่สำเร็จ: " + (ad.error || "Unknown error");
                applyBtn.disabled = false;
              }
            };
          }
        } catch {}
      })();
      if (r.status === "running" && r.mode === "free") {
        pollTimer = setTimeout(() => loadDetail(runId), 1200);
      }
    }

    async function submitGoal() {
      const input = document.getElementById("goalInput");
      const btn = document.getElementById("sendBtn");
      const goal = input.value.trim();
      if (!goal) return;
      btn.disabled = true;
      try {
        const res = await fetch("/api/runs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            goal,
            preset: document.getElementById("presetSelect").value,
            mode: document.getElementById("modeSelect").value,
            focusFiles: selectedFiles,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data.error || "Failed to start run");
          return;
        }
        input.value = "";
        activeId = data.runId;
        document.getElementById("filePicker").classList.remove("open");
        await loadRuns(false);
        loadDetail(activeId);
      } finally {
        btn.disabled = false;
      }
    }

    document.getElementById("sendBtn").onclick = submitGoal;
    document.getElementById("goalInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        submitGoal();
      }
    });
    document.getElementById("refreshBtn").onclick = () => loadRuns(false);
    loadRuns(true);
  </script>
</body>
</html>`;
}

export function createUiServer(store: TeamStore, targetRepo: string, deps?: UiServerDeps): http.Server {
  const presets = deps ? Object.keys(deps.squads.presets) : ["core", "fullstack", "data", "review", "code"];

  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;
    if (req.method === "POST" && !isAllowedLocalOrigin(req.headers.origin)) {
      sendJson(res, 403, { error: "Forbidden cross-origin request" });
      return;
    }

    try {
      if (req.method === "GET" && pathname === "/") {
        const html = renderControlPlaneHtml(targetRepo, presets);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
        });
        res.end(html);
        return;
      }

      if (req.method === "GET" && pathname === "/api/files") {
        if (!deps) {
          sendJson(res, 200, { files: [] });
          return;
        }
        const files = readRepoSnapshot(targetRepo, deps.squads.security);
        sendJson(res, 200, { files });
        return;
      }

      if (req.method === "GET" && pathname === "/api/runs") {
        sendJson(res, 200, { targetRepo, runs: store.listRuns(50) });
        return;
      }

      if (req.method === "POST" && pathname === "/api/runs") {
        if (!deps) {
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
        const run = store.createRun(
          targetRepo,
          parsed.data.goal,
          parsed.data.mode as RunMode,
          initialSquad,
          parsed.data.preset,
          parsed.data.focusFiles
        );

        if (parsed.data.mode === "manual") {
          const packPath = deps.engine.packCurrentStep(run.id);
          sendJson(res, 201, { runId: run.id, mode: "manual", packPath });
          return;
        }

        const adapter = deps.adapterFactory
          ? deps.adapterFactory()
          : new GeminiFreeAdapter({
              maxBackoffRetries: deps.models.maxBackoffRetries,
              baseBackoffMs: deps.models.baseBackoffMs,
            });
        void deps.engine.runAutomatic(run.id, adapter).catch(() => {
          store.updateRun(run.id, "blocked", store.getRun(run.id)?.current_squad ?? null);
        });
        sendJson(res, 202, { runId: run.id, mode: "free", status: "running" });
        return;
      }

      const detailMatch = pathname.match(/^\/api\/runs\/([^/]+)$/);
      if (req.method === "GET" && detailMatch && detailMatch[1]) {
        const detail = store.getRunDetail(decodeURIComponent(detailMatch[1]));
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        sendJson(res, 200, detail);
        return;
      }

      const resumeMatch = pathname.match(/^\/api\/runs\/([^/]+)\/resume$/);
      if (req.method === "POST" && resumeMatch && resumeMatch[1]) {
        if (!deps) {
          sendJson(res, 503, { error: "Orchestrator engine unavailable" });
          return;
        }
        const runId = decodeURIComponent(resumeMatch[1]);
        const run = store.getRun(runId);
        if (!run) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        store.updateRun(runId, "running", run.current_squad);
        const adapter = deps.adapterFactory
          ? deps.adapterFactory()
          : new GeminiFreeAdapter({
              maxBackoffRetries: deps.models.maxBackoffRetries,
              baseBackoffMs: deps.models.baseBackoffMs,
            });
        void deps.engine.runAutomatic(runId, adapter).catch(() => {
          store.updateRun(runId, "blocked", store.getRun(runId)?.current_squad ?? null);
        });
        sendJson(res, 202, { ok: true, runId, status: "running" });
        return;
      }

      const patchesMatch = pathname.match(/^\/api\/runs\/([^/]+)\/patches$/);
      if (req.method === "GET" && patchesMatch && patchesMatch[1]) {
        const runId = decodeURIComponent(patchesMatch[1]);
        const detail = store.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        const preview = previewPatches(targetRepo, patches, deps?.squads.security.denyPatterns ?? []);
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
        const detail = store.getRunDetail(runId);
        if (!detail) {
          sendJson(res, 404, { error: "Run not found" });
          return;
        }
        const patches = extractRunPatches(detail as unknown as { steps: Array<Record<string, unknown>> });
        if (patches.length === 0) {
          sendJson(res, 400, { error: "No patches found in this run" });
          return;
        }
        const applied = applyPatches(targetRepo, patches, deps?.squads.security.denyPatterns ?? []);
        if (!applied.ok) {
          sendJson(res, 409, { ok: false, error: applied.error });
          return;
        }
        store.decideApproval(runId, "approved", "Applied patches via Studio UI");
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
        const ok = store.decideApproval(decodeURIComponent(approveMatch[1]), parsed.data.decision, parsed.data.note);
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
}
