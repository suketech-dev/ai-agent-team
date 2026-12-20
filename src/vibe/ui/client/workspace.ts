export const CLIENT_WORKSPACE = `async function loadWorkspace() {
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
    allProjectFiles = [];
    activePreviewPath = "";
    closeAllEditorTabs();
    if (document.querySelector('[data-tab="sessions"]')?.getAttribute("aria-selected") === "true") {
      loadSessions();
    }
    if (document.querySelector('[data-tab="files"]')?.getAttribute("aria-selected") === "true") {
      loadProjectFiles();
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
async function browseWorkspace() {
  const errBox = el("wsError");
  errBox.classList.remove("show");
  el("wsSwitchBtn").disabled = true;
  try {
    const res = await fetch("/api/vibe/workspace/browse", {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
      body: "{}",
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Cannot open folder picker");
    if (!data.cancelled && data.path) {
      el("wsPathInput").value = data.path;
      await switchWorkspace(data.path);
    }
  } catch (err) {
    errBox.textContent = err?.message || String(err);
    errBox.classList.add("show");
  } finally {
    el("wsSwitchBtn").disabled = false;
  }
}

el("wsSwitchBtn").onclick = browseWorkspace;
el("wsPathInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); switchWorkspace(el("wsPathInput").value.trim()); }
});`;
