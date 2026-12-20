export const CLIENT_PALETTE = `const PALETTE_COMMANDS = [
  { label: "Agent: Run", hint: "⌘↵", btn: "runBtn" },
  { label: "Agent: Stop", hint: "Esc", btn: "stopBtn" },
  { label: "Review: Accept All & Verify", btn: "acceptBtn" },
  { label: "Review: Reject Staged Edits", btn: "rejectBtn" },
  { label: "Review: Undo Applied Changes", btn: "undoBtn" },
  { label: "Review: Auto-Fix Verify Errors", btn: "fixBtn" },
  { label: "View: Show Files", run: () => selectTab("files") },
  { label: "View: Show Diffs", run: () => selectTab("diffs") },
  { label: "View: Show Team Notes", run: () => selectTab("notes") },
  { label: "View: Show Verify Output", run: () => selectTab("verify") },
  { label: "View: Show Activity Log", run: () => selectTab("log") },
  { label: "View: Toggle Panel", hint: "⌘J", run: () => toggleBottomPanel() },
  { label: "View: Show Sessions", run: () => selectTab("sessions") },
  { label: "View: Toggle AI Panel", hint: "⌘B", run: () => el("sidebarToggleBtn").click() },
  { label: "View: Toggle Light/Dark Theme", run: () => el("themeBtn").click() },
  { label: "Diff: Unified Layout", run: () => el("viewUnified").click() },
  { label: "Diff: Split Layout", run: () => el("viewSplit").click() },
  { label: "Diff: Collapse / Expand All", btn: "toggleAllBtn" },
  { label: "Files: Refresh Explorer", run: () => loadProjectFiles() },
  { label: "Editor: Close Active Tab", run: () => { if (activePreviewPath) closeEditorTab(activePreviewPath); } },
  { label: "Editor: Close All Tabs", run: () => closeAllEditorTabs() },
  { label: "Workspace: Switch Project...", run: () => el("wsBtn").click() },
  { label: "Log: Clear Activity Log", btn: "clearLogBtn" },
];
let paletteItems = [];
let paletteIndex = 0;
let paletteReturnFocus = null;

function fuzzyRun(query, t, start) {
  let pos = start;
  let prev = -2;
  let score = 0;
  const idx = [];
  for (let qi = 0; qi < query.length; qi++) {
    const ch = query.charAt(qi);
    if (ch === " ") continue;
    const found = t.indexOf(ch, pos);
    if (found < 0) return null;
    idx.push(found);
    if (found === prev + 1) score += 8;
    const before = found === 0 ? "/" : t.charAt(found - 1);
    if (before === "/" || before === "." || before === "-" || before === "_" || before === " " || before === ":") score += 6;
    score -= (found - pos) * 0.2;
    prev = found;
    pos = found + 1;
  }
  return { score: score - t.length * 0.03, idx };
}

function fuzzyMatch(query, text) {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const base = t.lastIndexOf("/") + 1;
  if (base > 0) {
    const inBase = fuzzyRun(q, t, base);
    if (inBase) { inBase.score += 40; return inBase; }
  }
  return fuzzyRun(q, t, 0);
}

function paletteHl(text, hit, offset) {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = esc(text.charAt(i));
    out += hit.has(i + offset) ? "<mark>" + c + "</mark>" : c;
  }
  return out;
}

function paletteBuild() {
  const raw = el("paletteInput").value;
  const cmdMode = raw.charAt(0) === ">";
  const q = (cmdMode ? raw.slice(1) : raw).trim();
  const out = [];
  if (cmdMode) {
    PALETTE_COMMANDS.forEach((c) => {
      const enabled = c.btn ? !el(c.btn).disabled : true;
      const m = q ? fuzzyMatch(q, c.label) : { score: 0, idx: [] };
      if (m) out.push({ kind: "cmd", cmd: c, enabled, match: m });
    });
    out.sort((a, b) => (Number(b.enabled) - Number(a.enabled)) || (b.match.score - a.match.score));
  } else {
    const paths = allProjectFiles.map((f) => f.path);
    const recent = openTabs.slice().reverse();
    const ordered = q ? paths : recent.concat(paths.filter((p) => recent.indexOf(p) < 0));
    ordered.forEach((p) => {
      const m = q ? fuzzyMatch(q, p) : { score: 0, idx: [] };
      if (m) out.push({ kind: "file", path: p, match: m });
    });
    if (q) out.sort((a, b) => b.match.score - a.match.score);
  }
  return out;
}

function paletteRender() {
  const list = el("paletteList");
  const input = el("paletteInput");
  paletteItems = paletteBuild().slice(0, 60);
  if (paletteIndex >= paletteItems.length) paletteIndex = 0;
  if (!paletteItems.length) {
    list.innerHTML = '<div class="palette-empty">ไม่พบผลลัพธ์</div>';
    input.removeAttribute("aria-activedescendant");
    return;
  }
  list.innerHTML = paletteItems.map((it, i) => {
    const hit = new Set(it.match.idx);
    let main = "";
    let desc = "";
    let lead = "";
    if (it.kind === "cmd") {
      main = paletteHl(it.cmd.label, hit, 0);
    } else {
      const slash = it.path.lastIndexOf("/");
      const name = it.path.slice(slash + 1);
      const b = getFileBadge(name);
      lead = '<span class="ext-badge ' + b.cls + '">' + esc(b.label) + '</span>';
      main = paletteHl(name, hit, slash + 1);
      desc = slash > 0 ? paletteHl(it.path.slice(0, slash), hit, 0) : "";
    }
    const off = it.enabled === false;
    return '<div class="palette-item' + (i === paletteIndex ? " active" : "") + (off ? " disabled" : "") + '" role="option" id="pi-' + i + '" aria-selected="' + (i === paletteIndex ? "true" : "false") + '" aria-disabled="' + (off ? "true" : "false") + '" data-i="' + i + '">' +
      lead + '<span class="pi-main">' + main + '</span>' +
      (desc ? '<span class="pi-desc">' + desc + '</span>' : "") +
      (it.kind === "cmd" && it.cmd.hint ? '<span class="pi-hint">' + esc(it.cmd.hint) + '</span>' : "") +
    '</div>';
  }).join("");
  input.setAttribute("aria-activedescendant", "pi-" + paletteIndex);
}

function paletteSetIndex(i, noScroll) {
  if (!paletteItems.length) return;
  paletteIndex = (i + paletteItems.length) % paletteItems.length;
  const rows = el("paletteList").querySelectorAll(".palette-item");
  rows.forEach((r, k) => {
    const on = k === paletteIndex;
    r.classList.toggle("active", on);
    r.setAttribute("aria-selected", on ? "true" : "false");
  });
  const row = rows[paletteIndex];
  if (!row) return;
  el("paletteInput").setAttribute("aria-activedescendant", row.id);
  if (!noScroll) row.scrollIntoView({ block: "nearest" });
}

function openPalette(prefix) {
  const root = el("palette");
  const input = el("paletteInput");
  if (!root || !input) return;
  if (root.hidden) paletteReturnFocus = document.activeElement;
  root.hidden = false;
  input.value = prefix;
  paletteIndex = 0;
  paletteRender();
  input.focus();
  input.setSelectionRange(prefix.length, prefix.length);
}

function closePalette(restore) {
  const root = el("palette");
  if (!root || root.hidden) return;
  root.hidden = true;
  const back = paletteReturnFocus;
  paletteReturnFocus = null;
  if (restore && back && back.focus && document.contains(back)) back.focus();
}

function paletteRun(i) {
  const it = paletteItems[i];
  if (!it || it.enabled === false) return;
  if (it.kind === "cmd") {
    closePalette(true);
    if (it.cmd.btn) el(it.cmd.btn).click();
    else it.cmd.run();
  } else {
    closePalette(false);
    selectTab("files");
    previewProjectFile(it.path);
  }
}

(function wirePalette() {
  const root = el("palette");
  const input = el("paletteInput");
  const list = el("paletteList");
  if (!root || !input || !list) return;
  input.addEventListener("input", () => { paletteIndex = 0; paletteRender(); });
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown") { e.preventDefault(); paletteSetIndex(paletteIndex + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); paletteSetIndex(paletteIndex - 1); }
    else if (e.key === "Enter") { e.preventDefault(); paletteRun(paletteIndex); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closePalette(true); }
    else if (e.key === "Tab") { e.preventDefault(); }
  });
  list.addEventListener("mousedown", (e) => {
    e.preventDefault();
    const row = e.target.closest(".palette-item");
    if (row) paletteRun(Number(row.getAttribute("data-i")));
  });
  list.addEventListener("mousemove", (e) => {
    const row = e.target.closest(".palette-item");
    if (!row) return;
    const i = Number(row.getAttribute("data-i"));
    if (i !== paletteIndex) paletteSetIndex(i, true);
  });
  root.addEventListener("mousedown", (e) => {
    if (e.target === root) { e.preventDefault(); closePalette(true); }
  });
  document.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === "p") { e.preventDefault(); openPalette(e.shiftKey ? ">" : ""); }
    else if (e.key === "F1") { e.preventDefault(); openPalette(">"); }
  });
  const btn = el("paletteBtn");
  if (btn) btn.addEventListener("click", () => openPalette(""));
})();
`;
