export const CLIENT_FILES = `let allProjectFiles = [];
let activePreviewPath = "";
let expandedDirs = new Set(["src"]);
let treeAllExpanded = false;

function getFileBadge(filename) {
  const dot = filename.lastIndexOf(".");
  const ext = dot !== -1 ? filename.slice(dot).toLowerCase() : "";
  switch (ext) {
    case ".ts":
    case ".tsx": return { label: "TS", cls: "ext-ts" };
    case ".js":
    case ".mjs":
    case ".cjs": return { label: "JS", cls: "ext-js" };
    case ".md": return { label: "MD", cls: "ext-md" };
    case ".json": return { label: "{}", cls: "ext-json" };
    case ".css": return { label: "#", cls: "ext-css" };
    default: return { label: ext ? ext.slice(1, 4).toUpperCase() : "·", cls: "ext-etc" };
  }
}

function buildFileTree(files) {
  const root = { name: "", path: "", dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!cur.dirs.has(seg)) {
        cur.dirs.set(seg, { name: seg, path: parts.slice(0, i + 1).join("/"), dirs: new Map(), files: [] });
      }
      cur = cur.dirs.get(seg);
    }
    cur.files.push({ ...f, name: parts[parts.length - 1] });
  }
  return root;
}

function renderTreeNode(node, forceOpen) {
  const dirs = Array.from(node.dirs.values()).sort((a, b) => a.name.localeCompare(b.name));
  const files = [...node.files].sort((a, b) => a.name.localeCompare(b.name));
  let html = "";
  for (const d of dirs) {
    const isOpen = forceOpen || treeAllExpanded || expandedDirs.has(d.path);
    html += '<details class="tree-dir" data-dir="' + esc(d.path) + '"' + (isOpen ? " open" : "") + '>' +
      '<summary><span class="dir-chev">' + (isOpen ? "▾" : "▸") + '</span><span>' + esc(d.name) + '</span></summary>' +
      '<div class="tree-dir-children">' + renderTreeNode(d, forceOpen) + '</div>' +
    '</details>';
  }
  for (const f of files) {
    const b = getFileBadge(f.name);
    const active = f.path === activePreviewPath ? " active" : "";
    html += '<button type="button" class="tree-file' + active + '" data-file-path="' + esc(f.path) + '">' +
      '<span class="ext-badge ' + b.cls + '">' + esc(b.label) + '</span>' +
      '<span class="tree-file-name">' + esc(f.name) + '</span>' +
    '</button>';
  }
  return html;
}

function renderFileTree() {
  const box = el("fileTree");
  const meta = el("fileTreeMeta");
  const q = (el("fileSearch")?.value || "").trim().toLowerCase();
  const filtered = q ? allProjectFiles.filter((f) => f.path.toLowerCase().includes(q)) : allProjectFiles;
  if (meta) meta.textContent = filtered.length + " / " + allProjectFiles.length + " files";
  if (!filtered.length) {
    box.innerHTML = '<div class="empty">No matching files.</div>';
    return;
  }
  const tree = buildFileTree(filtered);
  box.innerHTML = renderTreeNode(tree, Boolean(q));

  box.querySelectorAll("details.tree-dir").forEach((det) => {
    det.addEventListener("toggle", () => {
      const dir = det.getAttribute("data-dir");
      const chev = det.querySelector(":scope > summary .dir-chev");
      if (chev) chev.textContent = det.open ? "▾" : "▸";
      if (!q && dir) {
        if (det.open) expandedDirs.add(dir);
        else expandedDirs.delete(dir);
      }
    });
  });

  box.querySelectorAll(".tree-file").forEach((btn) => {
    btn.onclick = () => {
      const p = btn.getAttribute("data-file-path");
      if (p) previewProjectFile(p);
    };
  });
}

async function previewProjectFile(filePath) {
  activePreviewPath = filePath;
  if (!openTabs.includes(filePath)) openTabs.push(filePath);
  renderEditorTabs();
  el("fileTree").querySelectorAll(".tree-file").forEach((b) => {
    b.classList.toggle("active", b.getAttribute("data-file-path") === filePath);
  });
  const head = el("filePreviewHead");
  const body = el("filePreviewBody");
  head.innerHTML = '<span class="muted">Loading ' + esc(filePath) + '...</span>';
  body.innerHTML = '<div class="empty">Loading...</div>';
  try {
    const res = await fetch("/api/vibe/file?path=" + encodeURIComponent(filePath));
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Cannot load file");
    if (activePreviewPath !== filePath) return;
    const b = getFileBadge(filePath);
    const kb = (data.size / 1024).toFixed(1) + " KB";
    head.innerHTML =
      '<div class="preview-title"><span class="ext-badge ' + b.cls + '">' + esc(b.label) + '</span><span>' + esc(data.path) + '</span><span class="badge">' + kb + '</span></div>' +
      '<div class="row">' +
        '<button type="button" id="copyPathBtn" class="sm ghost">Copy Path</button>' +
        '<button type="button" id="addPromptBtn" class="sm">+ Prompt</button>' +
      '</div>';
    el("copyPathBtn").onclick = async () => {
      try { await navigator.clipboard?.writeText(data.path); showToast("Copied: " + data.path); }
      catch { showToast("Copy failed"); }
    };
    el("addPromptBtn").onclick = () => {
      const input = el("prompt");
      const cur = input.value.trim();
      input.value = cur ? cur + " " + data.path : "Inspect " + data.path + ": ";
      input.focus();
      showToast("Added to prompt");
    };
    const lines = String(data.content || "").split("\\n");
    body.innerHTML = '<div class="preview-code">' + lines.map((line, i) =>
      '<div class="diff-row"><span class="ln">' + (i + 1) + '</span><span class="code">' + esc(line) + '</span></div>'
    ).join("") + '</div>';
  } catch (err) {
    head.innerHTML = '<span class="muted">' + esc(filePath) + '</span>';
    body.innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  }
}

async function loadProjectFiles() {
  const box = el("fileTree");
  try {
    const res = await fetch("/api/vibe/files");
    const data = await res.json();
    allProjectFiles = data.files || [];
    pruneEditorTabs();
    el("tabFiles").setAttribute("aria-label", "Files (" + allProjectFiles.length + ")");
    renderFileTree();
  } catch (err) {
    box.innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  }
}

el("fileSearch")?.addEventListener("input", renderFileTree);
el("treeRefreshBtn")?.addEventListener("click", loadProjectFiles);
el("treeToggleBtn")?.addEventListener("click", () => {
  treeAllExpanded = !treeAllExpanded;
  if (!treeAllExpanded) expandedDirs.clear();
  renderFileTree();
});
loadProjectFiles();

let atMatches = [];
let atIndex = 0;
let atRange = null;

function closeAtMenu() {
  const menu = el("atMenu");
  if (menu) menu.classList.remove("open");
  atMatches = [];
  atRange = null;
}

function insertAtFile(filePath) {
  const ta = el("prompt");
  if (!ta || !atRange) return;
  const val = ta.value;
  const before = val.slice(0, atRange.start);
  const after = val.slice(atRange.end);
  const inserted = "@" + filePath + " ";
  ta.value = before + inserted + after;
  const pos = before.length + inserted.length;
  ta.setSelectionRange(pos, pos);
  ta.focus();
  closeAtMenu();
}

function renderAtMenu() {
  const menu = el("atMenu");
  if (!menu || !atMatches.length) { closeAtMenu(); return; }
  menu.innerHTML = atMatches.map((f, i) => {
    const b = getFileBadge(f.path);
    return '<button type="button" class="at-item' + (i === atIndex ? " active" : "") + '" data-at-idx="' + i + '">' +
      '<span class="ext-badge ' + b.cls + '">' + esc(b.label) + '</span>' +
      '<span class="at-item-path">' + esc(f.path) + '</span>' +
    '</button>';
  }).join("");
  menu.classList.add("open");
  menu.querySelectorAll(".at-item").forEach((btn) => {
    btn.onmousedown = (e) => {
      e.preventDefault();
      const idx = Number(btn.getAttribute("data-at-idx"));
      if (atMatches[idx]) insertAtFile(atMatches[idx].path);
    };
  });
}

el("prompt")?.addEventListener("input", () => {
  const ta = el("prompt");
  const pos = ta.selectionStart ?? 0;
  const before = ta.value.slice(0, pos);
  const m = before.match(/(?:^|\s)@([^\s@]*)$/);
  if (!m) { closeAtMenu(); return; }
  const q = m[1].toLowerCase();
  const start = pos - m[1].length - 1;
  atRange = { start, end: pos };
  atMatches = allProjectFiles.filter((f) => f.path.toLowerCase().includes(q)).slice(0, 8);
  atIndex = 0;
  renderAtMenu();
});

el("prompt")?.addEventListener("keydown", (e) => {
  const menu = el("atMenu");
  if (!menu || !menu.classList.contains("open")) return;
  if (e.key === "ArrowDown") {
    e.preventDefault();
    atIndex = (atIndex + 1) % atMatches.length;
    renderAtMenu();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    atIndex = (atIndex - 1 + atMatches.length) % atMatches.length;
    renderAtMenu();
  } else if (e.key === "Enter" || e.key === "Tab") {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (atMatches[atIndex]) insertAtFile(atMatches[atIndex].path);
  } else if (e.key === "Escape") {
    e.preventDefault();
    e.stopImmediatePropagation();
    closeAtMenu();
  }
});

el("prompt")?.addEventListener("blur", () => setTimeout(closeAtMenu, 120));
`;
