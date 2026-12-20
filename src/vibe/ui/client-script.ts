export function renderVibeScript(params: { csrfToken: string }): string {
  return `const TOKEN = ${JSON.stringify(params.csrfToken)};
const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

let currentSessionId = null;
let lastVerifyOutput = "";
let activeAbort = null;
let timerHandle = null;
let diffMode = localStorage.getItem("vibe_diff_mode") || "unified";
let stagedEdits = new Map();
let appliedPaths = new Set();
let allSessions = [];
let sessFilter = "all";
let allCollapsed = false;
let toastTimer = null;

function showToast(msg) {
  const t = el("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

function setHeaderState(kind, label) {
  el("headerDot").className = "state-dot " + kind;
  el("headerStateText").textContent = label;
}

function appendLog(text, kind) {
  const line = document.createElement("div");
  line.className = "log-line " + (kind || "");
  const tag = kind === "tool" ? "→" : kind === "ok" ? "✓" : kind === "err" ? "!" : "●";
  line.innerHTML = '<span class="log-tag">' + tag + '</span><span>' + esc(text) + '</span>';
  const feed = el("status");
  feed.appendChild(line);
  feed.scrollTop = feed.scrollHeight;
}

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
  el("diffTools").style.visibility = name === "diffs" ? "visible" : "hidden";
  if (name === "sessions") loadSessions();
}
document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => selectTab(b.dataset.tab);
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.onclick = () => {
    el("prompt").value = btn.getAttribute("data-preset") || "";
    el("prompt").focus();
  };
});

el("clearLogBtn").onclick = () => {
  el("status").innerHTML = "";
  appendLog("Log cleared.", "muted");
};

function applyDiffMode(mode) {
  diffMode = mode;
  localStorage.setItem("vibe_diff_mode", mode);
  el("viewUnified").classList.toggle("active", mode === "unified");
  el("viewSplit").classList.toggle("active", mode === "split");
  rerenderAllDiffs();
}
el("viewUnified").onclick = () => applyDiffMode("unified");
el("viewSplit").onclick = () => applyDiffMode("split");
el("viewUnified").classList.toggle("active", diffMode === "unified");
el("viewSplit").classList.toggle("active", diffMode === "split");

el("toggleAllBtn").onclick = () => {
  allCollapsed = !allCollapsed;
  document.querySelectorAll("#panel-diffs .card").forEach((c) => {
    c.classList.toggle("collapsed", allCollapsed);
    const chev = c.querySelector(".chev");
    if (chev) chev.textContent = allCollapsed ? "▸" : "▾";
  });
  el("toggleAllBtn").textContent = allCollapsed ? "Expand All" : "Collapse All";
};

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

function renderSessionList() {
  const box = el("sessList");
  const q = (el("sessSearch").value || "").trim().toLowerCase();
  const filtered = allSessions.filter((s) => {
    if (sessFilter !== "all" && s.status !== sessFilter) return false;
    if (q && !String(s.prompt || "").toLowerCase().includes(q) && !String(s.id || "").toLowerCase().includes(q)) return false;
    return true;
  });
  if (!filtered.length) {
    box.innerHTML = '<div class="empty">No matching sessions.</div>';
    return;
  }
  box.innerHTML = filtered.map((s) => {
    const cls = s.status === "applied" ? "ok" : s.status === "rejected" ? "err" : s.status === "partial" ? "warn" : "";
    return '<div class="sess-item">' +
      '<div><div class="sess-prompt">' + esc(String(s.prompt || "").slice(0, 110)) + '</div>' +
      '<div class="sess-meta">' + esc(s.id) + ' · ' + esc(s.mode) + ' · ' + esc(s.fileCount) + ' file(s)</div></div>' +
      '<span class="badge ' + cls + '">' + esc(s.status) + '</span>' +
    '</div>';
  }).join("");
}

el("sessSearch").addEventListener("input", renderSessionList);
document.querySelectorAll("#sessFilters [data-filter]").forEach((btn) => {
  btn.onclick = () => {
    sessFilter = btn.getAttribute("data-filter") || "all";
    document.querySelectorAll("#sessFilters [data-filter]").forEach((b) => b.classList.toggle("active", b === btn));
    renderSessionList();
  };
});

async function loadSessions() {
  const box = el("sessList");
  try {
    const res = await fetch("/api/vibe/sessions");
    const data = await res.json();
    allSessions = data.sessions || [];
    renderSessionList();
  } catch (err) {
    box.innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  }
}

function countDiffStats(diff) {
  let add = 0, del = 0;
  String(diff || "").split("\\n").forEach((line) => {
    if (line.startsWith("+")) add++;
    else if (line.startsWith("-")) del++;
  });
  return { add, del };
}

function updateSummaryDock() {
  const count = stagedEdits.size;
  let totalAdd = 0, totalDel = 0;
  stagedEdits.forEach((edit) => {
    const st = countDiffStats(edit.diff);
    totalAdd += st.add;
    totalDel += st.del;
  });
  el("tabDiffs").textContent = "Diffs (" + count + ")";
  el("toggleAllBtn").disabled = count === 0;
  if (count === 0) {
    el("dockSummary").textContent = "No active changes";
    return;
  }
  const applied = appliedPaths.size;
  el("dockSummary").innerHTML =
    '<span>' + count + ' file(s)</span>' +
    '<span class="badge ok">+' + totalAdd + '</span>' +
    '<span class="badge err">-' + totalDel + '</span>' +
    (applied > 0 ? '<span class="badge blue">' + applied + ' applied</span>' : '');
}

function buildUnifiedHtml(diff) {
  const lines = String(diff || "").split("\\n");
  return lines.map((line, i) => {
    let cls = "";
    if (line.startsWith("+")) cls = "add";
    else if (line.startsWith("-")) cls = "del";
    return '<div class="diff-row ' + cls + '"><span class="ln">' + (i + 1) + '</span><span class="code">' + esc(line) + '</span></div>';
  }).join("");
}

function buildSplitHtml(diff) {
  const lines = String(diff || "").split("\\n");
  const leftRows = [];
  const rightRows = [];
  let lNum = 1, rNum = 1;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("-")) {
      const dels = [];
      const adds = [];
      while (i < lines.length && lines[i].startsWith("-")) { dels.push(lines[i++]); }
      while (i < lines.length && lines[i].startsWith("+")) { adds.push(lines[i++]); }
      const n = Math.max(dels.length, adds.length);
      for (let k = 0; k < n; k++) {
        if (k < dels.length) leftRows.push('<div class="split-cell del"><span class="ln">' + (lNum++) + '</span><span class="code">' + esc(dels[k]) + '</span></div>');
        else leftRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
        if (k < adds.length) rightRows.push('<div class="split-cell add"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(adds[k]) + '</span></div>');
        else rightRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
      }
    } else if (line.startsWith("+")) {
      leftRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
      rightRows.push('<div class="split-cell add"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      i++;
    } else {
      leftRows.push('<div class="split-cell"><span class="ln">' + (lNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      rightRows.push('<div class="split-cell"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      i++;
    }
  }
  return '<div class="split-grid"><div class="split-col">' + leftRows.join("") + '</div><div class="split-col">' + rightRows.join("") + '</div></div>';
}

function renderFileNav() {
  const panel = el("panel-diffs");
  let nav = el("fileNav");
  if (stagedEdits.size === 0) {
    if (nav) nav.remove();
    return;
  }
  if (!nav) {
    nav = document.createElement("div");
    nav.id = "fileNav";
    nav.className = "file-nav";
    panel.prepend(nav);
  }
  nav.innerHTML = "";
  stagedEdits.forEach((edit) => {
    const st = countDiffStats(edit.diff);
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "file-pill" + (appliedPaths.has(edit.path) ? " applied" : "");
    pill.innerHTML = '<span>' + esc(edit.path) + '</span><span style="color:var(--ok-text)">+' + st.add + '</span><span style="color:var(--err-text)">-' + st.del + '</span>';
    pill.onclick = () => {
      const card = panel.querySelector('[data-path="' + CSS.escape(edit.path) + '"]');
      if (card) {
        card.classList.remove("collapsed");
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        card.classList.add("highlight");
        setTimeout(() => card.classList.remove("highlight"), 1100);
      }
    };
    nav.appendChild(pill);
  });
}

function renderDiffCard(edit) {
  stagedEdits.set(edit.path, edit);
  const st = countDiffStats(edit.diff);
  const isApplied = appliedPaths.has(edit.path);
  const bodyHtml = diffMode === "split" ? buildSplitHtml(edit.diff) : buildUnifiedHtml(edit.diff);
  const actionCls = edit.action === "create" ? "ok" : edit.action === "delete" ? "err" : "blue";

  const card = document.createElement("article");
  card.className = "card" + (isApplied ? " applied-card" : "") + (allCollapsed ? " collapsed" : "");
  card.setAttribute("data-path", edit.path);
  card.innerHTML =
    '<div class="card-h">' +
      '<div class="file-title">' +
        '<button type="button" class="chev" aria-label="Toggle file">' + (allCollapsed ? "▸" : "▾") + '</button>' +
        '<span>' + esc(edit.path) + '</span>' +
        '<span class="badge ' + actionCls + '">' + esc(edit.action) + '</span>' +
      '</div>' +
      '<div class="row">' +
        '<span class="badge ok">+' + st.add + '</span>' +
        '<span class="badge err">-' + st.del + '</span>' +
        '<button type="button" class="sm ghost copy-btn">Copy</button>' +
        '<button type="button" class="sm success accept-one-btn"' + (isApplied ? " disabled" : "") + '>' + (isApplied ? "Applied" : "Accept") + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="card-sub">' + esc(edit.reason) + '</div>' +
    '<div class="diff-body">' + bodyHtml + '</div>';

  card.querySelector(".chev").onclick = () => {
    const collapsed = card.classList.toggle("collapsed");
    card.querySelector(".chev").textContent = collapsed ? "▸" : "▾";
  };
  card.querySelector(".copy-btn").onclick = async () => {
    try {
      await navigator.clipboard?.writeText(edit.diff || "");
      showToast("Copied diff: " + edit.path);
    } catch {
      showToast("Copy failed");
    }
  };
  card.querySelector(".accept-one-btn").onclick = () => acceptFiles([edit.path]);

  const panel = el("panel-diffs");
  const empty = panel.querySelector(".empty-stage, .empty");
  if (empty) empty.remove();
  renderFileNav();
  const prev = panel.querySelector('[data-path="' + CSS.escape(edit.path) + '"]');
  if (prev) prev.replaceWith(card);
  else panel.appendChild(card);

  updateSummaryDock();
}

function rerenderAllDiffs() {
  if (stagedEdits.size === 0) return;
  const panel = el("panel-diffs");
  panel.querySelectorAll(".card").forEach((c) => c.remove());
  stagedEdits.forEach((edit) => renderDiffCard(edit));
}

async function acceptFiles(paths) {
  if (!currentSessionId) return;
  selectTab("verify");
  el("panel-verify").innerHTML = '<div class="prose">Applying edits and running typecheck + test...</div>';
  el("fixBtn").disabled = true;
  setHeaderState("running", "Verifying...");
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
    data.applied.forEach((p) => appliedPaths.add(p));
    appendLog("Applied: " + data.applied.join(", "), "ok");
    el("panel-verify").innerHTML =
      '<div class="prose ' + (ok ? "ok" : "fail") + '">' + esc(lastVerifyOutput || "Applied") + '</div>';
    rerenderAllDiffs();
    const hasRemaining = Array.isArray(data.remainingPaths) && data.remainingPaths.length > 0;
    el("acceptBtn").disabled = !hasRemaining;
    el("rejectBtn").disabled = !hasRemaining;
    el("undoBtn").disabled = false;
    if (!ok) {
      el("fixBtn").disabled = false;
      setHeaderState("error", "Verify failed");
      showToast("Verify failed — Auto-Fix ready");
    } else {
      setHeaderState("ready", hasRemaining ? "Partial applied" : "Verified");
      showToast("Applied & verified");
    }
  } catch (err) {
    setHeaderState("error", "Error");
    el("panel-verify").innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  } finally {
    stopTimer();
  }
}

async function streamEndpoint(endpoint, body) {
  activeAbort = new AbortController();
  stagedEdits = new Map();
  appliedPaths = new Set();
  allCollapsed = false;
  el("toggleAllBtn").textContent = "Collapse All";
  resetPipeline();
  selectTab("diffs");
  setHeaderState("running", "Running...");

  el("runBtn").disabled = true;
  el("stopBtn").disabled = false;
  el("acceptBtn").disabled = true;
  el("fixBtn").disabled = true;
  el("rejectBtn").disabled = true;
  el("undoBtn").disabled = true;
  el("panel-diffs").innerHTML = '<div class="empty">Agents are inspecting the repo and staging diffs...</div>';
  el("panel-notes").innerHTML = '<div class="empty">Waiting for team summary...</div>';
  el("status").innerHTML = "";
  updateSummaryDock();
  appendLog("Starting run...", "muted");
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
    let hadError = false;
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
          appendLog(ev.message || "", "muted");
        }
        if (ev.type === "tool_call") {
          appendLog(ev.tool + " " + JSON.stringify(ev.args || {}), "tool");
        }
        if (ev.type === "staged_edit") renderDiffCard(ev.edit);
        if (ev.type === "message") {
          el("panel-notes").innerHTML = '<div class="prose">' + esc(ev.message) + '</div>';
        }
        if (ev.type === "error") {
          hadError = true;
          appendLog("ERROR: " + ev.message, "err");
          setHeaderState("error", "Error");
        }
        if (ev.type === "done") {
          appendLog("DONE (" + ev.message + ")", "ok");
        }
      }
    }
    if (stagedEdits.size > 0 && currentSessionId) {
      el("acceptBtn").disabled = false;
      el("rejectBtn").disabled = false;
      setHeaderState("staged", stagedEdits.size + " staged");
    } else if (!hadError) {
      setHeaderState("ready", "Ready");
    }
  } catch (err) {
    const aborted = err?.name === "AbortError";
    appendLog(aborted ? "Cancelled by user" : (err?.message || String(err)), aborted ? "muted" : "err");
    setHeaderState(aborted ? "ready" : "error", aborted ? "Cancelled" : "Error");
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
  if (e.key === "Escape") { if (el("wsModal").classList.contains("open")) closeWorkspaceModal(); else if (activeAbort) activeAbort.abort(); }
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
  appendLog("Rejected staged edits", "muted");
  el("acceptBtn").disabled = true;
  el("rejectBtn").disabled = true;
  setHeaderState("ready", "Rejected");
  showToast("Staged edits rejected");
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
  appliedPaths.clear();
  rerenderAllDiffs();
  appendLog("Reverted: " + data.reverted.join(", "), "ok");
  el("panel-verify").innerHTML = '<div class="empty">Reverted to previous state.</div>';
  el("undoBtn").disabled = true;
  el("fixBtn").disabled = true;
  setHeaderState("ready", "Reverted");
  showToast("Reverted changes");
};

async function loadWorkspace() {
  const res = await fetch("/api/vibe/workspace");
  const data = await res.json();
  el("repoNameLabel").textContent = data.repoName || "workspace";
  el("wsCurrentPath").textContent = data.repoRoot || "";
  el("wsPathInput").value = data.repoRoot || "";
  const list = el("wsRecentList");
  list.innerHTML = "";
  (data.recent || []).forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ws-item" + (p === data.repoRoot ? " current" : "");
    btn.innerHTML = '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(p) + '</span>' + (p === data.repoRoot ? '<span class="badge blue">active</span>' : '');
    btn.onclick = () => switchWorkspace(p);
    list.appendChild(btn);
  });
}

async function openWorkspaceModal() {
  el("wsError").classList.remove("show");
  el("wsModal").classList.add("open");
  try {
    await loadWorkspace();
    el("wsPathInput").focus();
    el("wsPathInput").select();
  } catch (err) {
    el("wsError").textContent = err?.message || String(err);
    el("wsError").classList.add("show");
  }
}

function closeWorkspaceModal() {
  el("wsModal").classList.remove("open");
  el("wsBtn")?.focus();
}

async function switchWorkspace(targetPath) {
  const errBox = el("wsError");
  errBox.classList.remove("show");
  el("wsSwitchBtn").disabled = true;
  try {
    const res = await fetch("/api/vibe/workspace", {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
      body: JSON.stringify({ path: targetPath }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Cannot switch workspace");
    currentSessionId = null;
    lastVerifyOutput = "";
    stagedEdits = new Map();
    appliedPaths = new Set();
    resetPipeline();
    el("repoNameLabel").textContent = data.repoName || "workspace";
    el("panel-diffs").innerHTML = '<div class="empty-stage"><div class="empty-icon" aria-hidden="true">Δ</div><h2>Switched to ' + esc(data.repoName) + '</h2><p>ทุกการแก้ไขจะถูกจำกัดให้อยู่ใน ' + esc(data.repoRoot) + ' และต้องกด Accept ก่อนเขียนไฟล์จริง</p></div>';
    el("panel-notes").innerHTML = '<div class="empty">Architect plan, Reviewer verdict, and QA checklist will appear here.</div>';
    el("panel-verify").innerHTML = '<div class="empty">Verification output will appear here after accepting edits.</div>';
    el("acceptBtn").disabled = true;
    el("fixBtn").disabled = true;
    el("rejectBtn").disabled = true;
    el("undoBtn").disabled = true;
    updateSummaryDock();
    setHeaderState("ready", "Ready");
    appendLog("Switched workspace -> " + data.repoRoot, "ok");
    showToast("Workspace: " + data.repoName);
    closeWorkspaceModal();
    if (document.querySelector('[data-tab="sessions"]')?.getAttribute("aria-selected") === "true") {
      loadSessions();
    }
  } catch (err) {
    errBox.textContent = err?.message || String(err);
    errBox.classList.add("show");
  } finally {
    el("wsSwitchBtn").disabled = false;
  }
}

el("wsBtn").onclick = openWorkspaceModal;
el("wsCloseBtn").onclick = closeWorkspaceModal;
el("wsModal").onclick = (e) => { if (e.target === el("wsModal")) closeWorkspaceModal(); };
el("wsSwitchBtn").onclick = () => switchWorkspace(el("wsPathInput").value.trim());
el("wsPathInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); switchWorkspace(el("wsPathInput").value.trim()); }
});`;
}
