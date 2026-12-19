import http from "node:http";
import { z } from "zod";
import type { TeamStore } from "../store/db.js";

const ApproveBodySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    note: z.string().max(500).optional(),
  })
  .strict();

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

function readBody(req: http.IncomingMessage, maxBytes = 8192): Promise<string> {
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

function renderControlPlaneHtml(targetRepo: string): string {
  const safeRepo = targetRepo.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="th" data-theme="dark">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Agent Team — Control Plane</title>
  <style>
    :root {
      --yaru-aubergine: #2c001e;
      --yaru-aubergine-deep: #1e0014;
      --yaru-orange: #e95420;
      --yaru-orange-hover: #f36a39;
      --bg: #16161a;
      --surface: #202026;
      --surface-alt: #282830;
      --border: #363640;
      --text: #f3f3f5;
      --muted: #a6a6b3;
      --ok: #2ecc71;
      --warn: #f59e0b;
      --err: #ef4444;
    }
    [data-theme="light"] {
      --bg: #f6f5f4;
      --surface: #ffffff;
      --surface-alt: #efeeec;
      --border: #d8d6d2;
      --text: #1f1f24;
      --muted: #5e5e69;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg); color: var(--text); display: grid;
      grid-template-columns: 72px 320px 1fr; min-height: 100vh;
    }
    .dock {
      background: linear-gradient(180deg, var(--yaru-aubergine), var(--yaru-aubergine-deep));
      display: flex; flex-direction: column; align-items: center; padding: 16px 8px; gap: 12px;
      border-right: 1px solid rgba(255,255,255,0.08);
    }
    .dock-logo {
      width: 44px; height: 44px; border-radius: 12px; background: var(--yaru-orange);
      color: #fff; font-weight: 800; display: grid; place-items: center; font-size: 16px;
    }
    .dock-btn {
      width: 44px; height: 44px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.06); color: #fff; cursor: pointer; font-size: 13px; font-weight: 600;
    }
    .dock-btn:hover { background: rgba(233,84,32,0.35); }
    .dock-btn:focus-visible, button:focus-visible { outline: 2px solid var(--yaru-orange); outline-offset: 2px; }
    .sidebar {
      background: var(--surface); border-right: 1px solid var(--border);
      display: flex; flex-direction: column; overflow: hidden;
    }
    .sidebar-head { padding: 16px; border-bottom: 1px solid var(--border); }
    .sidebar-head h1 { margin: 0; font-size: 15px; }
    .repo-path { font-size: 11px; color: var(--muted); word-break: break-all; margin-top: 4px; }
    .run-list { overflow-y: auto; flex: 1; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
    .run-item {
      width: 100%; text-align: left; padding: 10px 12px; border-radius: 8px;
      border: 1px solid var(--border); background: var(--surface-alt); color: var(--text); cursor: pointer;
    }
    .run-item.active { border-color: var(--yaru-orange); box-shadow: 0 0 0 1px var(--yaru-orange); }
    .run-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 12px; }
    .run-goal { font-size: 13px; font-weight: 600; margin-top: 4px; }
    .badge {
      padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600;
      background: var(--border); color: var(--text);
    }
    .badge.completed, .badge.approved { background: rgba(46,204,113,0.18); color: var(--ok); }
    .badge.awaiting_approval { background: rgba(245,158,11,0.2); color: var(--warn); }
    .badge.blocked, .badge.rejected { background: rgba(239,68,68,0.2); color: var(--err); }
    main { padding: 20px 24px; overflow-y: auto; }
    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin: 16px 0; }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; }
    .kpi-label { font-size: 11px; color: var(--muted); text-transform: uppercase; }
    .kpi-val { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .stepper { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 20px; }
    .step-pill {
      padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600;
      background: var(--surface); border: 1px solid var(--border);
    }
    .step-pill.done { border-color: var(--ok); color: var(--ok); }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
      padding: 14px 16px; margin-bottom: 12px;
    }
    .card h3 { margin: 0 0 8px; font-size: 14px; display: flex; justify-content: space-between; }
    .meta { font-size: 12px; color: var(--muted); margin-bottom: 8px; }
    pre {
      background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
      padding: 10px; overflow-x: auto; font-size: 12px; margin: 8px 0 0;
    }
    .approval-bar {
      display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 12px 0;
      padding: 12px; border-radius: 10px; border: 1px solid var(--warn); background: rgba(245,158,11,0.08);
    }
    .btn-primary {
      background: var(--yaru-orange); color: #fff; border: none; padding: 8px 14px;
      border-radius: 8px; font-weight: 600; cursor: pointer;
    }
    .btn-primary:hover { background: var(--yaru-orange-hover); }
    .btn-danger {
      background: transparent; color: var(--err); border: 1px solid var(--err);
      padding: 8px 14px; border-radius: 8px; font-weight: 600; cursor: pointer;
    }
    @media (max-width: 900px) {
      body { grid-template-columns: 56px 1fr; }
      .sidebar { grid-column: 2; border-right: none; border-bottom: 1px solid var(--border); max-height: 240px; }
      main { grid-column: 2; }
    }
  </style>
</head>
<body>
  <nav class="dock" aria-label="Control Plane Dock">
    <div class="dock-logo" title="AI Agent Team">AT</div>
    <button class="dock-btn" id="refreshBtn" title="Refresh runs" aria-label="Refresh">↻</button>
    <button class="dock-btn" id="themeBtn" title="Toggle Light/Dark theme" aria-label="Toggle theme">◐</button>
  </nav>
  <aside class="sidebar" aria-label="Run History">
    <div class="sidebar-head">
      <h1>AI Agent Team</h1>
      <div class="repo-path">${safeRepo}</div>
    </div>
    <div class="run-list" id="runList"></div>
  </aside>
  <main id="detail" aria-live="polite">
    <p style="color:var(--muted)">เลือก Run จากแถบซ้ายเพื่อดูรายละเอียด Squad, Token และ Artifacts</p>
  </main>
  <script>
    const esc = (s) => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    let activeId = null;
    const savedTheme = localStorage.getItem("aat_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);

    document.getElementById("themeBtn").onclick = () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("aat_theme", next);
    };

    async function loadRuns() {
      const res = await fetch("/api/runs");
      const data = await res.json();
      const list = document.getElementById("runList");
      if (!data.runs.length) {
        list.innerHTML = '<div style="padding:12px;color:var(--muted);font-size:13px">ยังไม่มีประวัติ Run</div>';
        return;
      }
      if (!activeId) activeId = data.runs[0].id;
      list.innerHTML = data.runs.map((r) => \`
        <button class="run-item \${r.id === activeId ? "active" : ""}" data-id="\${esc(r.id)}">
          <div class="run-top">
            <span>\${esc(r.id)} · \${esc(r.preset || "core")}</span>
            <span class="badge \${esc(r.status)}">\${esc(r.status)}</span>
          </div>
          <div class="run-goal">\${esc(r.goal)}</div>
        </button>
      \`).join("");
      list.querySelectorAll(".run-item").forEach((btn) => {
        btn.onclick = () => { activeId = btn.dataset.id; loadRuns(); loadDetail(activeId); };
      });
      loadDetail(activeId);
    }

    async function loadDetail(runId) {
      const res = await fetch("/api/runs/" + encodeURIComponent(runId));
      if (!res.ok) return;
      const d = await res.json();
      const r = d.run;
      const approvalHtml = d.pendingApprovals > 0 ? \`
        <div class="approval-bar">
          <strong>HITL Approval Required:</strong>
          <span>พบงานเสี่ยงที่รอการอนุมัติ (\${d.pendingApprovals})</span>
          <button class="btn-primary" id="approveBtn">Approve</button>
          <button class="btn-danger" id="rejectBtn">Reject</button>
        </div>
      \` : "";
      const stepsHtml = d.steps.map((s) => \`
        <div class="card">
          <h3><span>\${esc(s.squad.toUpperCase())}</span><span class="badge \${esc(s.status)}">\${esc(s.status)}</span></h3>
          <div class="meta">model: \${esc(s.model)} · tokens: \${s.input_tokens} in / \${s.output_tokens} out · retry: \${s.retry_count} · \${s.duration_ms}ms</div>
          <div>\${esc(s.handoff.summary)}</div>
          <pre>\${esc(JSON.stringify(s.handoff, null, 2))}</pre>
        </div>
      \`).join("");

      document.getElementById("detail").innerHTML = \`
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <h2 style="margin:0">\${esc(r.goal)}</h2>
          <span class="badge \${esc(r.status)}">\${esc(r.status)}</span>
        </div>
        <div class="meta" style="margin-top:4px">\${esc(r.id)} · mode: \${esc(r.mode)} · preset: \${esc(r.preset)}</div>
        \${approvalHtml}
        <div class="kpi-grid">
          <div class="kpi"><div class="kpi-label">Input Tokens</div><div class="kpi-val">\${d.totalInputTokens}</div></div>
          <div class="kpi"><div class="kpi-label">Output Tokens</div><div class="kpi-val">\${d.totalOutputTokens}</div></div>
          <div class="kpi"><div class="kpi-label">Steps</div><div class="kpi-val">\${d.steps.length}</div></div>
          <div class="kpi"><div class="kpi-label">Artifacts</div><div class="kpi-val">\${d.artifactCount}</div></div>
        </div>
        <div class="stepper">
          \${d.steps.map((s) => \`<span class="step-pill done">✓ \${esc(s.squad)}</span>\`).join("")}
          \${r.current_squad ? \`<span class="step-pill">→ \${esc(r.current_squad)}</span>\` : ""}
        </div>
        \${stepsHtml || '<div class="card">ยังไม่มี Step ที่เสร็จสิ้น</div>'}
      \`;

      const decide = async (decision) => {
        await fetch("/api/runs/" + encodeURIComponent(runId) + "/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, note: "Decided via Control Plane UI" }),
        });
        loadRuns();
      };
      const approveBtn = document.getElementById("approveBtn");
      const rejectBtn = document.getElementById("rejectBtn");
      if (approveBtn) approveBtn.onclick = () => decide("approved");
      if (rejectBtn) rejectBtn.onclick = () => decide("rejected");
    }

    document.getElementById("refreshBtn").onclick = loadRuns;
    loadRuns();
  </script>
</body>
</html>`;
}

export function createUiServer(store: TeamStore, targetRepo: string): http.Server {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/") {
        const html = renderControlPlaneHtml(targetRepo);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
          "X-Frame-Options": "DENY",
          "Referrer-Policy": "no-referrer",
        });
        res.end(html);
        return;
      }

      if (req.method === "GET" && pathname === "/api/runs") {
        sendJson(res, 200, { targetRepo, runs: store.listRuns(50) });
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
