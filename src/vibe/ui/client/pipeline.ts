export const CLIENT_PIPELINE = `function startTimer() {
  const t0 = Date.now();
  el("timer").textContent = "0.0s";
  clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    el("timer").textContent = ((Date.now() - t0) / 1000).toFixed(1) + "s";
  }, 100);
}
function stopTimer() { clearInterval(timerHandle); timerHandle = null; }

function resetPipeline() {
  ["architect", "builder", "reviewer", "qa"].forEach((r) => {
    const n = el("st-" + r);
    n.className = "node";
    n.querySelector("small").textContent = "idle";
  });
}
function updatePipeline(msg) {
  const s = msg.match(/^\\[(architect|builder|reviewer|qa)\\] started/);
  if (s) {
    const n = el("st-" + s[1]);
    n.className = "node active";
    n.querySelector("small").textContent = "running";
  }
  const d = msg.match(/^\\[(architect|builder|reviewer|qa)\\] (?:done|stopped).*?([0-9.]+s)/);
  if (d) {
    const n = el("st-" + d[1]);
    n.className = "node done";
    n.querySelector("small").textContent = d[2];
  }
}`;
