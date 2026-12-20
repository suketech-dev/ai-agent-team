export const CLIENT_SESSIONS = `function renderSessionList() {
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
}`;
