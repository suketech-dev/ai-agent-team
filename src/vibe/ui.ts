const escServer = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));

export function renderVibeHtml(params: {
  csrfToken: string;
  repoName: string;
  modelName: string;
}): string {
  return `<!doctype html>
<html lang="th" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AI Agent Team — Next Studio</title>
<style>
  :root, [data-theme="dark"] {
    --bg: #000000;
    --surface: #0a0a0a;
    --surface-2: #111111;
    --hover: #1a1a1a;
    --border: #262626;
    --border-strong: #404040;
    --text: #ededed;
    --muted: #888888;
    --cta-bg: #ededed;
    --cta-text: #000000;
    --cta-hover: #ffffff;
    --ok: #30a46c;
    --ok-soft: rgba(48,164,108,.12);
    --ok-text: #6ee7b7;
    --err: #e5484d;
    --err-soft: rgba(229,72,77,.12);
    --err-text: #ff9592;
    --blue: #3291ff;
    --blue-soft: rgba(50,145,255,.12);
    --code-bg: #050505;
  }
  [data-theme="light"] {
    --bg: #ffffff;
    --surface: #fafafa;
    --surface-2: #f4f4f5;
    --hover: #ececee;
    --border: #e5e5e5;
    --border-strong: #d4d4d4;
    --text: #171717;
    --muted: #666666;
    --cta-bg: #171717;
    --cta-text: #ffffff;
    --cta-hover: #000000;
    --ok: #047857;
    --ok-soft: rgba(16,185,129,.10);
    --ok-text: #065f46;
    --err: #dc2626;
    --err-soft: rgba(220,38,38,.08);
    --err-text: #991b1b;
    --blue: #0070f3;
    --blue-soft: rgba(0,112,243,.08);
    --code-bg: #fafafa;
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.65;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }
  :focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }

  header {
    height: 52px;
    padding: 0 20px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }
  .crumb { display: flex; align-items: center; gap: 10px; font-size: 13px; }
  .mark {
    width: 22px; height: 22px; border-radius: 50%;
    background: var(--cta-bg); color: var(--cta-text);
    display: grid; place-items: center; font-size: 11px; font-weight: 800;
  }
  .slash { color: var(--border-strong); font-weight: 300; }
  .crumb strong { font-weight: 600; letter-spacing: -.01em; }
  .meta { display: flex; align-items: center; gap: 8px; }

  .badge {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 2px 8px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--surface-2);
    font-size: 11px; font-weight: 500; color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .badge.ok { border-color: transparent; background: var(--ok-soft); color: var(--ok-text); }
  .badge.err { border-color: transparent; background: var(--err-soft); color: var(--err-text); }
  .badge.blue { border-color: transparent; background: var(--blue-soft); color: var(--blue); }

  main {
    flex: 1;
    display: grid;
    grid-template-columns: 390px minmax(0, 1fr);
    min-height: 0;
  }
  .left {
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex; flex-direction: column;
    min-height: 0;
    padding: 16px;
    gap: 12px;
  }
  .field-label {
    display: flex; justify-content: space-between; align-items: center;
    font-size: 12px; font-weight: 500; color: var(--muted);
  }
  textarea {
    width: 100%; min-height: 112px; max-height: 220px;
    padding: 11px 12px; border-radius: 6px;
    background: var(--code-bg); color: var(--text);
    border: 1px solid var(--border);
    font: inherit; font-size: 13px; line-height: 1.65;
    resize: vertical;
  }
  textarea:hover { border-color: var(--border-strong); }

  .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  select {
    height: 34px; padding: 0 10px; border-radius: 6px;
    background: var(--bg); color: var(--text);
    border: 1px solid var(--border); font: inherit; font-size: 12.5px;
  }
  button {
    height: 34px; padding: 0 12px; border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-2); color: var(--text);
    font: inherit; font-size: 12.5px; font-weight: 500;
    cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
    transition: background .12s, border-color .12s, opacity .12s;
  }
  button:hover:not(:disabled) { background: var(--hover); border-color: var(--border-strong); }
  button:disabled { opacity: .4; cursor: not-allowed; }
  button.primary {
    background: var(--cta-bg); color: var(--cta-text); border-color: transparent; font-weight: 600;
  }
  button.primary:hover:not(:disabled) { background: var(--cta-hover); }
  button.ghost { background: transparent; border-color: var(--border); }
  button.danger { color: var(--err-text); border-color: var(--border); background: transparent; }
  button.danger:hover:not(:disabled) { background: var(--err-soft); border-color: var(--err); }
  button.success { background: var(--ok-soft); color: var(--ok-text); border-color: transparent; }
  button.sm { height: 26px; padding: 0 8px; font-size: 11.5px; }

  .timer {
    margin-left: auto; font-size: 12px; color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  .pipeline {
    display: grid; grid-template-columns: repeat(4, 1fr);
    border: 1px solid var(--border); border-radius: 6px; overflow: hidden;
    background: var(--code-bg);
  }
  .node {
    padding: 7px 6px; text-align: center; font-size: 11px; color: var(--muted);
    border-right: 1px solid var(--border); font-weight: 500;
  }
  .node:last-child { border-right: none; }
  .node.active { background: var(--blue-soft); color: var(--blue); }
  .node.done { background: var(--ok-soft); color: var(--ok-text); }
  .node small {
    display: block; font-size: 10.5px; opacity: .85; margin-top: 1px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .feed {
    flex: 1; min-height: 0; overflow: auto;
    background: var(--code-bg); border: 1px solid var(--border); border-radius: 6px;
    padding: 10px 12px; font-size: 11.5px; line-height: 1.6;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    white-space: pre-wrap; color: var(--muted);
  }

  .right { display: flex; flex-direction: column; min-height: 0; background: var(--bg); }
  .tabs {
    height: 44px; padding: 0 20px;
    display: flex; align-items: center; gap: 18px;
    border-bottom: 1px solid var(--border); background: var(--bg);
    flex-shrink: 0;
  }
  .tab {
    height: 44px; padding: 0 2px; border: none; border-radius: 0;
    border-bottom: 2px solid transparent; background: transparent;
    color: var(--muted); font-size: 13px; font-weight: 500;
  }
  .tab:hover:not(:disabled) { background: transparent; color: var(--text); }
  .tab[aria-selected="true"] { color: var(--text); border-bottom-color: var(--text); }

  .panel {
    flex: 1; min-height: 0; overflow: auto; padding: 20px;
    display: none; flex-direction: column; gap: 14px;
  }
  .panel.active { display: flex; }

  .empty {
    border: 1px dashed var(--border); border-radius: 8px;
    padding: 40px 24px; text-align: center; color: var(--muted); font-size: 13px;
  }
  .card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px; overflow: hidden;
  }
  .card-h {
    padding: 9px 14px; background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .file-title {
    display: flex; align-items: center; gap: 8px; min-width: 0;
    font-size: 12.5px; font-weight: 600;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .card-sub {
    padding: 6px 14px; font-size: 12px; color: var(--muted);
    border-bottom: 1px solid var(--border); background: var(--surface);
  }
  .diff-body { background: var(--code-bg); overflow: auto; }
  .diff-row {
    display: grid; grid-template-columns: 44px 1fr;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px; line-height: 1.55;
  }
  .ln {
    text-align: right; padding-right: 10px; color: var(--muted); opacity: .55; user-select: none;
  }
  .diff-row.add { background: var(--ok-soft); color: var(--ok-text); }
  .diff-row.del { background: var(--err-soft); color: var(--err-text); }
  .code { white-space: pre; padding-right: 12px; }

  .prose {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px; padding: 16px; white-space: pre-wrap;
    font-size: 13px; line-height: 1.7;
  }
  .prose.ok { border-color: var(--ok); }
  .prose.fail { border-color: var(--err); }

  .sess-item {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 12px 14px; border: 1px solid var(--border); border-radius: 8px;
    background: var(--surface);
  }
  .sess-prompt { font-size: 13px; font-weight: 500; }
  .sess-meta { font-size: 11.5px; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }

  @media (max-width: 900px) {
    body { overflow: auto; }
    main { grid-template-columns: 1fr; }
    .left { border-right: none; border-bottom: 1px solid var(--border); }
  }
</style>
</head>
<body>
<header role="banner">
  <div class="crumb">
    <div class="mark" aria-hidden="true">▲</div>
    <span>${escServer(params.repoName)}</span>
    <span class="slash">/</span>
    <strong>Vibe Studio</strong>
    <span class="badge blue">Review-First</span>
  </div>
  <div class="meta">
    <span class="badge">${escServer(params.modelName)}</span>
    <button id="themeBtn" class="ghost sm" type="button" aria-label="สลับธีม Light/Dark">Light</button>
  </div>
</header>

<main>
  <section class="left" aria-label="Prompt Composer">
    <label class="field-label" for="prompt">
      <span>Instruction</span>
      <span>⌘↵ Run · Esc Stop</span>
    </label>
    <textarea id="prompt" placeholder="Describe the change you want the AI agent team to propose..."></textarea>

    <div class="row">
      <select id="modeSel" aria-label="Agent mode">
        <option value="team">Team · 4 agents</option>
        <option value="fast">Fast · Builder only</option>
      </select>
      <button id="runBtn" class="primary" type="button">Run</button>
      <button id="stopBtn" class="ghost" type="button" disabled>Stop</button>
      <span id="timer" class="timer">0.0s</span>
    </div>

    <div class="row">
      <button id="acceptBtn" class="success" type="button" disabled>Accept All &amp; Verify</button>
      <button id="fixBtn" class="ghost" type="button" disabled>Auto-Fix</button>
      <button id="rejectBtn" class="danger" type="button" disabled>Reject</button>
      <button id="undoBtn" class="ghost" type="button" disabled>Undo</button>
    </div>

    <div class="pipeline" role="list" aria-label="Agent pipeline">
      <div class="node" id="st-architect" role="listitem">Architect<small>idle</small></div>
      <div class="node" id="st-builder" role="listitem">Builder<small>idle</small></div>
      <div class="node" id="st-reviewer" role="listitem">Reviewer<small>idle</small></div>
      <div class="node" id="st-qa" role="listitem">QA<small>idle</small></div>
    </div>

    <div id="status" class="feed" role="log" aria-live="polite">Ready. Changes are staged for review before touching disk.</div>
  </section>

  <section class="right" aria-label="Workspace">
    <nav class="tabs" role="tablist" aria-label="Views">
      <button class="tab" role="tab" aria-selected="true" data-tab="diffs" id="tabDiffs">Diffs (0)</button>
      <button class="tab" role="tab" aria-selected="false" data-tab="notes" id="tabNotes">Team Notes</button>
      <button class="tab" role="tab" aria-selected="false" data-tab="verify" id="tabVerify">Verify</button>
      <button class="tab" role="tab" aria-selected="false" data-tab="sessions" id="tabSessions">Sessions</button>
    </nav>

    <div class="panel active" role="tabpanel" id="panel-diffs" aria-labelledby="tabDiffs">
      <div class="empty">Staged diffs will appear here. Review each file and accept individually or all at once.</div>
    </div>
    <div class="panel" role="tabpanel" id="panel-notes" aria-labelledby="tabNotes">
      <div class="empty">Architect plan, Reviewer verdict, and QA checklist will appear here.</div>
    </div>
    <div class="panel" role="tabpanel" id="panel-verify" aria-labelledby="tabVerify">
      <div class="empty">Verification output (typecheck &amp; test) will appear here after accepting edits.</div>
    </div>
    <div class="panel" role="tabpanel" id="panel-sessions" aria-labelledby="tabSessions">
      <div class="empty">Loading session history...</div>
    </div>
  </section>
</main>

<script>
const TOKEN = ${JSON.stringify(params.csrfToken)};
const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

let currentSessionId = null;
let lastVerifyOutput = "";
let activeAbort = null;
let timerHandle = null;
let stagedCount = 0;

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("vibe_theme", theme);
  el("themeBtn").textContent = theme === "dark" ? "Light" : "Dark";
}
applyTheme(localStorage.getItem("vibe_theme") || "dark");
el("themeBtn").onclick = () => {
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
};

function selectTab(name) {
  document.querySelectorAll(".tab").forEach((b) => {
    b.setAttribute("aria-selected", b.dataset.tab === name ? "true" : "false");
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("active", p.id === "panel-" + name);
  });
  if (name === "sessions") loadSessions();
}
document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => selectTab(b.dataset.tab);
});

function startTimer() {
  const t0 = Date.now();
  el("timer").textContent = "0.0s";
  clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    el("timer").textContent = ((Date.now() - t0) / 1000).toFixed(1) + "s";
  }, 100);
}
function stopTimer() { clearInterval(timerHandle); timerHandle = null; }

function resetPipeline() {
  ["architect", "builder", "reviewer", "qa"].forEach((r) => {
    const n = el("st-" + r);
    n.className = "node";
    n.querySelector("small").textContent = "idle";
  });
}
function updatePipeline(msg) {
  const s = msg.match(/^\\[(architect|builder|reviewer|qa)\\] started/);
  if (s) {
    const n = el("st-" + s[1]);
    n.className = "node active";
    n.querySelector("small").textContent = "running";
  }
  const d = msg.match(/^\\[(architect|builder|reviewer|qa)\\] (?:done|stopped).*?([0-9.]+s)/);
  if (d) {
    const n = el("st-" + d[1]);
    n.className = "node done";
    n.querySelector("small").textContent = d[2];
  }
}

async function loadSessions() {
  const panel = el("panel-sessions");
  try {
    const res = await fetch("/api/vibe/sessions");
    const data = await res.json();
    const list = data.sessions || [];
    if (!list.length) {
      panel.innerHTML = '<div class="empty">No saved sessions yet.</div>';
      return;
    }
    panel.innerHTML = list.map((s) =>
      '<div class="sess-item">' +
        '<div><div class="sess-prompt">' + esc(s.prompt.slice(0, 90)) + '</div>' +
        '<div class="sess-meta">' + esc(s.id) + ' · ' + esc(s.mode) + ' · ' + esc(s.fileCount) + ' file(s)</div></div>' +
        '<span class="badge ' + (s.status === "applied" ? "ok" : s.status === "rejected" ? "err" : "") + '">' + esc(s.status) + '</span>' +
      '</div>'
    ).join("");
  } catch (err) {
    panel.innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  }
}

async function acceptFiles(paths) {
  if (!currentSessionId) return;
  selectTab("verify");
  el("panel-verify").innerHTML = '<div class="prose">Applying edits and running typecheck + test...</div>';
  el("fixBtn").disabled = true;
  startTimer();
  try {
    const payload = paths ? { sessionId: currentSessionId, paths } : { sessionId: currentSessionId };
    const res = await fetch("/api/vibe/accept", {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Accept failed");
    const ok = Boolean(data.verify?.ok);
    lastVerifyOutput = data.verify?.output || "";
    el("status").textContent += "\\n✓ Applied: " + data.applied.join(", ");
    el("panel-verify").innerHTML =
      '<div class="prose ' + (ok ? "ok" : "fail") + '">' + esc(lastVerifyOutput || "Applied") + '</div>';
    data.applied.forEach((p) => {
      const card = document.querySelector('[data-path="' + CSS.escape(p) + '"]');
      const b = card?.querySelector(".accept-one-btn");
      if (b) { b.disabled = true; b.textContent = "Applied"; }
    });
    const hasRemaining = Array.isArray(data.remainingPaths) && data.remainingPaths.length > 0;
    el("acceptBtn").disabled = !hasRemaining;
    el("rejectBtn").disabled = !hasRemaining;
    el("undoBtn").disabled = false;
    if (!ok) el("fixBtn").disabled = false;
  } catch (err) {
    el("panel-verify").innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  } finally {
    stopTimer();
  }
}

function renderDiffCard(edit) {
  const lines = String(edit.diff || "").split("\\n");
  let addCount = 0, delCount = 0;
  const rows = lines.map((line, i) => {
    let cls = "";
    if (line.startsWith("+")) { cls = "add"; addCount++; }
    else if (line.startsWith("-")) { cls = "del"; delCount++; }
    return '<div class="diff-row ' + cls + '"><span class="ln">' + (i + 1) + '</span><span class="code">' + esc(line) + '</span></div>';
  }).join("");

  const card = document.createElement("article");
  card.className = "card";
  card.setAttribute("data-path", edit.path);
  card.innerHTML =
    '<div class="card-h">' +
      '<div class="file-title"><span>' + esc(edit.path) + '</span><span class="badge">' + esc(edit.action) + '</span></div>' +
      '<div class="row">' +
        '<span class="badge ok">+' + addCount + '</span>' +
        '<span class="badge err">-' + delCount + '</span>' +
        '<button type="button" class="sm ghost copy-btn">Copy</button>' +
        '<button type="button" class="sm success accept-one-btn">Accept</button>' +
      '</div>' +
    '</div>' +
    '<div class="card-sub">' + esc(edit.reason) + '</div>' +
    '<div class="diff-body">' + rows + '</div>';

  card.querySelector(".copy-btn").onclick = () => navigator.clipboard?.writeText(edit.diff || "");
  card.querySelector(".accept-one-btn").onclick = () => acceptFiles([edit.path]);

  const panel = el("panel-diffs");
  const empty = panel.querySelector(".empty");
  if (empty) empty.remove();
  const prev = panel.querySelector('[data-path="' + CSS.escape(edit.path) + '"]');
  if (prev) prev.replaceWith(card);
  else panel.appendChild(card);

  stagedCount = panel.querySelectorAll(".card").length;
  el("tabDiffs").textContent = "Diffs (" + stagedCount + ")";
}

async function streamEndpoint(endpoint, body) {
  activeAbort = new AbortController();
  stagedCount = 0;
  resetPipeline();
  selectTab("diffs");

  el("runBtn").disabled = true;
  el("stopBtn").disabled = false;
  el("acceptBtn").disabled = true;
  el("fixBtn").disabled = true;
  el("rejectBtn").disabled = true;
  el("undoBtn").disabled = true;
  el("tabDiffs").textContent = "Diffs (0)";
  el("panel-diffs").innerHTML = '<div class="empty">Agents are inspecting the repo and staging diffs...</div>';
  el("panel-notes").innerHTML = '<div class="empty">Waiting for team summary...</div>';
  el("status").textContent = "Starting...";
  startTimer();

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
      body: JSON.stringify(body),
      signal: activeAbort.signal,
    });
    if (!res.ok) throw new Error(await res.text());

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split("\\n\\n");
      buf = parts.pop() || "";
      for (const part of parts) {
        if (!part.startsWith("data:")) continue;
        const ev = JSON.parse(part.slice(5).trim());
        if (ev.sessionId) currentSessionId = ev.sessionId;
        if (ev.type === "status") {
          updatePipeline(ev.message || "");
          el("status").textContent += "\\n" + ev.message;
        }
        if (ev.type === "tool_call") {
          el("status").textContent += "\\n-> " + ev.tool + " " + JSON.stringify(ev.args || {});
        }
        if (ev.type === "staged_edit") renderDiffCard(ev.edit);
        if (ev.type === "message") {
          el("panel-notes").innerHTML = '<div class="prose">' + esc(ev.message) + '</div>';
        }
        if (ev.type === "error") el("status").textContent += "\\nERROR: " + ev.message;
        if (ev.type === "done") el("status").textContent += "\\nDONE (" + ev.message + ")";
        el("status").scrollTop = el("status").scrollHeight;
      }
    }
    if (stagedCount > 0 && currentSessionId) {
      el("acceptBtn").disabled = false;
      el("rejectBtn").disabled = false;
    }
  } catch (err) {
    el("status").textContent += "\\n" + (err?.name === "AbortError" ? "Cancelled" : (err?.message || String(err)));
  } finally {
    stopTimer();
    activeAbort = null;
    el("runBtn").disabled = false;
    el("stopBtn").disabled = true;
  }
}

el("prompt").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !el("runBtn").disabled) {
    e.preventDefault();
    el("runBtn").click();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && activeAbort) activeAbort.abort();
});

el("stopBtn").onclick = () => { if (activeAbort) activeAbort.abort(); };
el("runBtn").onclick = () => {
  const prompt = el("prompt").value.trim();
  if (!prompt) return;
  currentSessionId = null;
  streamEndpoint("/api/vibe/run", { prompt, mode: el("modeSel").value });
};
el("fixBtn").onclick = () => {
  if (!currentSessionId || !lastVerifyOutput) return;
  streamEndpoint("/api/vibe/fix", { sessionId: currentSessionId, verifyOutput: lastVerifyOutput });
};
el("acceptBtn").onclick = () => acceptFiles();
el("rejectBtn").onclick = async () => {
  if (!currentSessionId) return;
  await fetch("/api/vibe/reject", {
    method: "POST",
    headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
    body: JSON.stringify({ sessionId: currentSessionId }),
  });
  el("status").textContent += "\\nRejected staged edits";
  el("acceptBtn").disabled = true;
  el("rejectBtn").disabled = true;
};
el("undoBtn").onclick = async () => {
  if (!currentSessionId) return;
  const res = await fetch("/api/vibe/undo", {
    method: "POST",
    headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
    body: JSON.stringify({ sessionId: currentSessionId }),
  });
  const data = await res.json();
  if (!res.ok) {
    el("panel-verify").innerHTML = '<div class="prose fail">' + esc(data.error || "Undo failed") + '</div>';
    selectTab("verify");
    return;
  }
  el("status").textContent += "\\nReverted: " + data.reverted.join(", ");
  el("panel-verify").innerHTML = '<div class="empty">Reverted to previous state.</div>';
  el("undoBtn").disabled = true;
  el("fixBtn").disabled = true;
};
</script>
</body>
</html>`;
}
