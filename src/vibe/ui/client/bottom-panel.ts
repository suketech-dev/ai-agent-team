export const CLIENT_BOTTOM_PANEL = `const BP_MIN = 120;
const BP_DEFAULT = 240;
const BP_TABS = ["log", "notes", "verify"];
let bpOpen = localStorage.getItem("vibe_bp_open") !== "0";
let bpTab = localStorage.getItem("vibe_bp_tab");
if (BP_TABS.indexOf(bpTab) < 0) bpTab = "log";
let bpHeight = Number(localStorage.getItem("vibe_bp_h")) || BP_DEFAULT;

function bpMax() {
  const panel = el("bottomPanel");
  const host = panel && panel.parentElement;
  const total = (host && host.clientHeight) || window.innerHeight;
  return Math.max(BP_MIN, total - 200);
}
function bpClamp(h) { return Math.min(Math.max(h, BP_MIN), bpMax()); }

function persistBottomPanel() {
  localStorage.setItem("vibe_bp_open", bpOpen ? "1" : "0");
  localStorage.setItem("vibe_bp_tab", bpTab);
  localStorage.setItem("vibe_bp_h", String(Math.round(bpHeight)));
}

function scrollLogToEnd() {
  const feed = el("status");
  if (feed) feed.scrollTop = feed.scrollHeight;
}

function applyBottomPanel() {
  const panel = el("bottomPanel");
  if (!panel) return;
  const h = bpClamp(bpHeight);
  panel.style.setProperty("--bp-h", h + "px");
  panel.classList.toggle("open", bpOpen);
  const rz = el("bpResizer");
  rz.hidden = !bpOpen;
  rz.setAttribute("aria-valuenow", String(Math.round(h)));
  rz.setAttribute("aria-valuemax", String(bpMax()));
  const toggle = el("bpToggle");
  toggle.setAttribute("aria-expanded", bpOpen ? "true" : "false");
  toggle.textContent = bpOpen ? "▾" : "▴";
  BP_TABS.forEach((name) => {
    const btn = document.querySelector('[data-bp="' + name + '"]');
    const pane = document.querySelector('[data-pane="' + name + '"]');
    const on = name === bpTab;
    btn.setAttribute("aria-selected", on ? "true" : "false");
    btn.tabIndex = on ? 0 : -1;
    pane.hidden = !on;
    if (on && bpOpen) btn.classList.remove("has-new", "bad");
  });
  el("clearLogBtn").hidden = bpTab !== "log";
}

function showBottomTab(name) {
  bpTab = BP_TABS.indexOf(name) < 0 ? "log" : name;
  bpOpen = true;
  applyBottomPanel();
  persistBottomPanel();
  if (bpTab === "log") scrollLogToEnd();
}

function toggleBottomPanel() {
  bpOpen = !bpOpen;
  applyBottomPanel();
  persistBottomPanel();
  if (bpOpen && bpTab === "log") scrollLogToEnd();
}

function bpMarkNew(name, bad) {
  if (bpOpen && bpTab === name) return;
  const btn = document.querySelector('[data-bp="' + name + '"]');
  if (!btn) return;
  btn.classList.add("has-new");
  if (bad) btn.classList.add("bad");
}

(function wireBottomPanel() {
  const rz = el("bpResizer");
  if (!rz || !el("bottomPanel")) return;

  function watch(node, name, pick) {
    if (!node) return;
    new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((n) => {
          if (n.nodeType !== 1) return;
          const hit = pick(n);
          if (hit) bpMarkNew(name, hit === "bad");
        });
      }
    }).observe(node, { childList: true });
  }
  watch(el("status"), "log", (n) => (n.classList.contains("err") ? "bad" : ""));
  watch(el("panel-notes"), "notes", (n) => (n.classList.contains("prose") ? "ok" : ""));
  watch(el("panel-verify"), "verify", (n) => (n.classList.contains("prose") ? (n.classList.contains("fail") ? "bad" : "ok") : ""));

  document.querySelectorAll("[data-bp]").forEach((b) => {
    b.addEventListener("click", () => showBottomTab(b.getAttribute("data-bp")));
  });
  el("bpTabs").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const i = BP_TABS.indexOf(bpTab);
    const next = BP_TABS[(i + (e.key === "ArrowRight" ? 1 : -1) + BP_TABS.length) % BP_TABS.length];
    e.preventDefault();
    showBottomTab(next);
    document.querySelector('[data-bp="' + next + '"]').focus();
  });
  el("bpToggle").addEventListener("click", toggleBottomPanel);

  let drag = null;
  function endDrag() {
    if (!drag) return;
    drag = null;
    rz.classList.remove("dragging");
    document.body.classList.remove("bp-dragging");
    persistBottomPanel();
  }
  rz.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !bpOpen) return;
    e.preventDefault();
    drag = { y: e.clientY, h: bpClamp(bpHeight) };
    rz.setPointerCapture(e.pointerId);
    rz.classList.add("dragging");
    document.body.classList.add("bp-dragging");
  });
  rz.addEventListener("pointermove", (e) => {
    if (!drag) return;
    bpHeight = bpClamp(drag.h + (drag.y - e.clientY));
    applyBottomPanel();
  });
  rz.addEventListener("pointerup", endDrag);
  rz.addEventListener("pointercancel", endDrag);
  rz.addEventListener("lostpointercapture", endDrag);
  rz.addEventListener("dblclick", () => {
    bpHeight = BP_DEFAULT;
    applyBottomPanel();
    persistBottomPanel();
  });
  rz.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 60 : 20;
    const cur = bpClamp(bpHeight);
    if (e.key === "ArrowUp") bpHeight = bpClamp(cur + step);
    else if (e.key === "ArrowDown") bpHeight = bpClamp(cur - step);
    else if (e.key === "Home") bpHeight = BP_MIN;
    else if (e.key === "End") bpHeight = bpMax();
    else return;
    e.preventDefault();
    applyBottomPanel();
    persistBottomPanel();
  });

  window.addEventListener("resize", () => { if (bpOpen) applyBottomPanel(); });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j") {
      e.preventDefault();
      toggleBottomPanel();
    }
  });

  applyBottomPanel();
  if (bpOpen && bpTab === "log") scrollLogToEnd();
})();
`;
