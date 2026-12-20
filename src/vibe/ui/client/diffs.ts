export const CLIENT_DIFFS = `function countDiffStats(diff) {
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
  setDiffCount(count);
  el("toggleAllBtn").disabled = count === 0;
  if (count === 0) {
    el("dockSummary").textContent = "No active changes";
    el("acceptBtn").textContent = "Accept All & Verify";
    return;
  }
  const applied = appliedPaths.size;
  const pendingCount = Math.max(count - applied, 0);
  el("acceptBtn").textContent = pendingCount > 0 ? "Accept All & Verify (" + pendingCount + ")" : "Accept All & Verify";
  el("dockSummary").innerHTML =
    '<span>' + count + (count === 1 ? ' file' : ' files') + '</span>' +
    '<span class="badge ok">+' + totalAdd + '</span>' +
    '<span class="badge err">-' + totalDel + '</span>' +
    (applied > 0 ? '<span class="badge blue">' + applied + ' applied</span>' : '') +
    (applied > 0 && pendingCount > 0 ? '<span class="badge warn">' + pendingCount + ' pending</span>' : '');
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
}`;
