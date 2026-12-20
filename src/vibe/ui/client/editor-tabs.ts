export const CLIENT_EDITOR_TABS = `let openTabs = [];

function tabParts(path) {
  const slash = path.lastIndexOf("/");
  return { base: path.slice(slash + 1), dir: slash > 0 ? path.slice(0, slash) : "" };
}

function renderEditorTabs() {
  const box = el("editorTabs");
  if (!box) return;
  box.innerHTML = openTabs.map((p) => {
    const parts = tabParts(p);
    const dup = openTabs.some((o) => o !== p && tabParts(o).base === parts.base);
    const b = getFileBadge(parts.base);
    const on = p === activePreviewPath;
    return '<div class="editor-tab' + (on ? " active" : "") + '" data-path="' + esc(p) + '" role="presentation">' +
      '<button type="button" class="et-label" role="tab" aria-selected="' + (on ? "true" : "false") + '" tabindex="' + (on ? "0" : "-1") + '" title="' + esc(p) + '">' +
        '<span class="ext-badge ' + b.cls + '">' + esc(b.label) + '</span>' +
        '<span class="et-name">' + esc(parts.base) + '</span>' +
        (dup && parts.dir ? '<span class="et-dir">' + esc(parts.dir) + '</span>' : "") +
      '</button>' +
      '<button type="button" class="et-close" tabindex="-1" aria-label="Close ' + esc(parts.base) + '" title="Close">×</button>' +
    '</div>';
  }).join("");
  const active = box.querySelector(".editor-tab.active");
  if (active) active.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function focusActiveEditorTab() {
  const lbl = document.querySelector("#editorTabs .editor-tab.active .et-label");
  if (lbl) lbl.focus();
}

function showEmptyEditor() {
  const head = el("filePreviewHead");
  const body = el("filePreviewBody");
  if (head) head.innerHTML = '<span class="muted">No file selected</span>';
  if (body) body.innerHTML = '<div class="preview-empty"><div class="empty-icon" aria-hidden="true">⌘</div><div>Click any file in the tree, or press ⌘P to search.</div></div>';
  const tree = el("fileTree");
  if (tree) tree.querySelectorAll(".tree-file").forEach((b) => b.classList.remove("active"));
}

function closeEditorTab(path) {
  const i = openTabs.indexOf(path);
  if (i < 0) return;
  openTabs.splice(i, 1);
  if (path === activePreviewPath) {
    const next = openTabs[i] || openTabs[i - 1];
    if (next) { previewProjectFile(next); return; }
    activePreviewPath = "";
    showEmptyEditor();
  }
  renderEditorTabs();
}

function closeAllEditorTabs() {
  openTabs = [];
  activePreviewPath = "";
  showEmptyEditor();
  renderEditorTabs();
}

function pruneEditorTabs() {
  const known = new Set(allProjectFiles.map((f) => f.path));
  const before = openTabs.length;
  openTabs = openTabs.filter((p) => known.has(p));
  if (activePreviewPath && !known.has(activePreviewPath)) {
    activePreviewPath = "";
    showEmptyEditor();
  }
  if (openTabs.length !== before) renderEditorTabs();
}

(function wireEditorTabs() {
  const box = el("editorTabs");
  if (!box) return;
  box.addEventListener("click", (e) => {
    const tab = e.target.closest(".editor-tab");
    if (!tab) return;
    const p = tab.getAttribute("data-path");
    if (e.target.closest(".et-close")) closeEditorTab(p);
    else previewProjectFile(p);
  });
  box.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); });
  box.addEventListener("auxclick", (e) => {
    if (e.button !== 1) return;
    const tab = e.target.closest(".editor-tab");
    if (!tab) return;
    e.preventDefault();
    closeEditorTab(tab.getAttribute("data-path"));
  });
  box.addEventListener("keydown", (e) => {
    const tab = e.target.closest(".editor-tab");
    if (!tab) return;
    const path = tab.getAttribute("data-path");
    if (e.key === "Delete") {
      e.preventDefault();
      closeEditorTab(path);
      focusActiveEditorTab();
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const i = openTabs.indexOf(path);
    if (i < 0) return;
    e.preventDefault();
    previewProjectFile(openTabs[(i + (e.key === "ArrowRight" ? 1 : -1) + openTabs.length) % openTabs.length]);
    focusActiveEditorTab();
  });
})();
`;
