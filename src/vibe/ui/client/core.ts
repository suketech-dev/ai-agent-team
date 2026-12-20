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
  if (name === "files") loadProjectFiles();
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
`;
}
