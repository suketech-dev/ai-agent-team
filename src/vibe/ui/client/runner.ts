export const CLIENT_RUNNER = `async function acceptFiles(paths) {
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
  showBottomTab("log");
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
          finalizeActiveStage("failed");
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
    finalizeActiveStage(aborted ? "stopped" : "failed");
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
};`;
