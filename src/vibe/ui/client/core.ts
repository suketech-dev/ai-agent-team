export function renderClientCore(params: { csrfToken: string }): string {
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
  const sb = el("statusbar");
  if (sb) sb.setAttribute("data-state", kind);
  const sbt = el("sbStateText");
  if (sbt) sbt.textContent = label;
}

function appendLog(text, kind) {
  const feed = el("status");
  const nearBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  const line = document.createElement("div");
  line.className = "log-line " + (kind || "");
  const tag = kind === "tool" ? "→" : kind === "ok" ? "✓" : kind === "err" ? "!" : "●";
  const now = new Date();
  const ts = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
  line.innerHTML = '<span class="log-time">' + ts + '</span><span class="log-tag">' + tag + '</span><span>' + esc(text) + '</span>';
  feed.appendChild(line);
  while (feed.children.length > 500) feed.removeChild(feed.firstChild);
  if (nearBottom) feed.scrollTop = feed.scrollHeight;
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

const TAB_TITLES = { files: "Files", diffs: "Diffs", notes: "Team Notes", verify: "Verify", sessions: "Sessions" };
function selectTab(name) {
  if (name === "notes" || name === "verify" || name === "log") { showBottomTab(name); return; }
  document.querySelectorAll("[data-tab]").forEach((b) => {
    const on = b.dataset.tab === name;
    b.setAttribute("aria-selected", on ? "true" : "false");
    b.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("active", p.id === "panel-" + name);
  });
  el("diffTools").style.visibility = name === "diffs" ? "visible" : "hidden";
  const vt = el("viewTitle");
  if (vt) vt.textContent = TAB_TITLES[name] || name;
  if (name === "sessions") loadSessions();
  if (name === "files") loadProjectFiles();
}
function setDiffCount(n) {
  const b = el("diffBadge");
  if (b) { b.textContent = n > 99 ? "99+" : String(n); b.hidden = n === 0; }
  const t = el("tabDiffs");
  if (t) t.setAttribute("aria-label", "Diffs (" + n + ")");
  const sbd = el("sbDiffs");
  if (sbd) sbd.textContent = "Δ " + n + (n === 1 ? " file" : " files");
}
document.querySelectorAll("[data-tab]").forEach((b) => {
  b.onclick = () => selectTab(b.dataset.tab);
});
el("rail")?.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const tabs = Array.from(document.querySelectorAll("#rail [data-tab]"));
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  const next = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
  next.focus();
  selectTab(next.dataset.tab);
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
function setSidebarCollapsed(collapsed) {
  const m = document.querySelector("main");
  if (!m) return;
  m.classList.toggle("sidebar-collapsed", collapsed);
  localStorage.setItem("vibe_sidebar", collapsed ? "collapsed" : "open");
  const btn = el("sidebarToggleBtn");
  if (btn) btn.setAttribute("aria-pressed", collapsed ? "true" : "false");
}
setSidebarCollapsed(localStorage.getItem("vibe_sidebar") === "collapsed");
el("sidebarToggleBtn")?.addEventListener("click", () => {
  const m = document.querySelector("main");
  setSidebarCollapsed(!m?.classList.contains("sidebar-collapsed"));
});
document.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
    e.preventDefault();
    const m = document.querySelector("main");
    setSidebarCollapsed(!m?.classList.contains("sidebar-collapsed"));
  }
});

(function initStatusBar() {
  const label = el("repoNameLabel");
  const out = el("sbWorkspaceName");
  if (label && out) {
    out.textContent = label.textContent;
    new MutationObserver(() => { out.textContent = label.textContent; }).observe(label, { childList: true, characterData: true, subtree: true });
  }
  el("sbWorkspace")?.addEventListener("click", () => el("wsBtn").click());
  el("sbPanel")?.addEventListener("click", () => el("sidebarToggleBtn").click());
  const mode = el("modeSel");
  const sbMode = el("sbMode");
  const syncMode = () => { if (mode && sbMode) sbMode.textContent = mode.options[mode.selectedIndex].text; };
  if (mode) mode.addEventListener("change", syncMode);
  syncMode();
})();
`;
}
