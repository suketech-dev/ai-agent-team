export const CLIENT_PIPELINE = `const STAGE_LABEL = { architect: "Architect", builder: "Builder", reviewer: "Reviewer", qa: "QA" };
let stageTicker = null;

function startTimer() {
  const t0 = Date.now();
  el("timer").textContent = "0.0s";
  clearInterval(timerHandle);
  timerHandle = setInterval(() => {
    el("timer").textContent = ((Date.now() - t0) / 1000).toFixed(1) + "s";
  }, 100);
}
function stopTimer() { clearInterval(timerHandle); timerHandle = null; stopStageTicker(); }
function stopStageTicker() { clearInterval(stageTicker); stageTicker = null; }

function resetPipeline() {
  stopStageTicker();
  ["architect", "builder", "reviewer", "qa"].forEach((r) => {
    const n = el("st-" + r);
    n.className = "node";
    n.removeAttribute("aria-current");
    n.querySelector("small").textContent = "idle";
  });
}
function updatePipeline(msg) {
  const s = msg.match(/^\\[(architect|builder|reviewer|qa)\\] started/);
  if (s) {
    stopStageTicker();
    const n = el("st-" + s[1]);
    const small = n.querySelector("small");
    const t0 = Date.now();
    n.className = "node active";
    n.setAttribute("aria-current", "step");
    small.textContent = "0.0s";
    stageTicker = setInterval(() => {
      small.textContent = ((Date.now() - t0) / 1000).toFixed(1) + "s";
    }, 100);
    setHeaderState("running", STAGE_LABEL[s[1]] + " running");
  }
  const d = msg.match(/^\\[(architect|builder|reviewer|qa)\\] (done|stopped|failed|error)/);
  if (d) {
    stopStageTicker();
    const n = el("st-" + d[1]);
    const t = msg.match(/([0-9.]+s)/);
    const cls = d[2] === "done" ? "done" : d[2] === "stopped" ? "stopped" : "failed";
    n.className = "node " + cls;
    n.removeAttribute("aria-current");
    n.querySelector("small").textContent = t ? t[1] : d[2];
    if (cls === "failed") setHeaderState("error", STAGE_LABEL[d[1]] + " failed");
  }
}
function finalizeActiveStage(kind) {
  stopStageTicker();
  document.querySelectorAll(".node.active").forEach((n) => {
    const small = n.querySelector("small");
    n.className = "node " + kind;
    n.removeAttribute("aria-current");
    small.textContent = kind + " " + small.textContent;
  });
}
`;
