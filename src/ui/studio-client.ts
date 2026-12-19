const HIGHLIGHT_PATTERNS: Record<string, { source: string; flags: string }> = {
  js: {
    source: [
      "/\\*[\\s\\S]*?\\*/",
      "//[^\\n]*",
      '"(?:\\\\.|[^"\\\\])*"',
      "'(?:\\\\.|[^'\\\\])*'",
      "\\b(?:import|export|from|default|const|let|var|function|async|await|return|if|else|for|while|switch|case|break|continue|try|catch|finally|throw|new|class|extends|implements|interface|type|enum|public|private|protected|readonly|as|typeof|instanceof|in|of|void|null|undefined|true|false)\\b",
      "\\b\\d+(?:\\.\\d+)?\\b",
      "\\b[A-Z][A-Za-z0-9_]*\\b",
      "\\b[a-zA-Z_$][A-Za-z0-9_$]*(?=\\s*\\()",
    ].join("|"),
    flags: "g",
  },
  json: {
    source: '"(?:\\\\.|[^"\\\\])*"\\s*:|"(?:\\\\.|[^"\\\\])*"|\\b(?:true|false|null)\\b|-?\\b\\d+(?:\\.\\d+)?\\b',
    flags: "g",
  },
  css: {
    source: [
      "/\\*[\\s\\S]*?\\*/",
      '"(?:\\\\.|[^"\\\\])*"',
      "'(?:\\\\.|[^'\\\\])*'",
      "#[0-9a-fA-F]{3,8}\\b",
      "--[a-zA-Z0-9-]+",
      "\\b\\d+(?:\\.\\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\\b",
      "@[a-zA-Z-]+",
      "[a-zA-Z-]+(?=\\s*:)",
    ].join("|"),
    flags: "g",
  },
  html: {
    source: [
      "<!--[\\s\\S]*?-->",
      "</?[a-zA-Z0-9-]+",
      "/?>",
      '"(?:\\\\.|[^"\\\\])*"',
      "'(?:\\\\.|[^'\\\\])*'",
      "\\b[a-zA-Z-:]+(?=\\s*=)",
    ].join("|"),
    flags: "g",
  },
  md: {
    source: "^#{1,6}\\s[^\\n]*|^\\s*[-*]\\s|\\*\\*[^*]+\\*\\*",
    flags: "gm",
  },
  yaml: {
    source: [
      "#[^\\n]*",
      '"(?:\\\\.|[^"\\\\])*"',
      "'(?:\\\\.|[^'\\\\])*'",
      "^[\\t ]*[a-zA-Z0-9_.-]+(?=\\s*:)",
      "\\b(?:true|false|null)\\b",
      "\\b\\d+(?:\\.\\d+)?\\b",
    ].join("|"),
    flags: "gm",
  },
};

const JS_KEYWORDS = new Set([
  "import","export","from","default","const","let","var","function","async","await",
  "return","if","else","for","while","switch","case","break","continue","try","catch",
  "finally","throw","new","class","extends","implements","interface","type","enum",
  "public","private","protected","readonly","as","typeof","instanceof","in","of","void",
]);

export function renderStudioClientScript(presetsJson: string): string {
  return `
    const AVAILABLE_PRESETS = ${presetsJson};
    const HL_PATTERNS = ${JSON.stringify(HIGHLIGHT_PATTERNS)};
    const JS_KW_SET = new Set(${JSON.stringify(Array.from(JS_KEYWORDS))});
    const STATUS_META = {
      running: { label: "กำลังทำงาน", cls: "b-run" },
      awaiting_approval: { label: "รอตรวจอนุมัติ", cls: "b-warn" },
      approved: { label: "อนุมัติแล้ว", cls: "b-ok" },
      completed: { label: "เสร็จสิ้น", cls: "b-ok" },
      blocked: { label: "ติดขัด", cls: "b-err" },
      needs_revision: { label: "ต้องปรับแก้", cls: "b-warn" }
    };
    const SQUAD_LABELS = {
      orchestrator: "Orchestrator",
      product: "Product",
      design: "Design",
      data: "Data",
      engineering: "Engineering",
      qa: "QA"
    };
    const QUICK_PROMPTS = [
      { badge: "Agent", title: "สร้างไฟล์ helper ใหม่", desc: "ให้ Agent สร้างฟังก์ชันใหม่พร้อม Diff ให้กด Apply", tab: "agent", text: "สร้างไฟล์ src/utils/format-duration.ts ที่มีฟังก์ชัน formatDuration(ms: number): string แปลงมิลลิวินาทีเป็นข้อความสั้นๆ พร้อม JSDoc ภาษาไทย" },
      { badge: "Ask", title: "รีวิวความปลอดภัยไฟล์ที่เปิด", desc: "โหมด Ask ตรวจหาบั๊กและ edge case โดยไม่แก้ไฟล์", tab: "ask", text: "รีวิวความปลอดภัยและ edge case ของไฟล์ที่แนบ พร้อมสรุปจุดที่ควรแก้เป็นข้อๆ" },
      { badge: "Agent", title: "เพิ่ม JSDoc ภาษาไทย", desc: "ให้ Agent แก้ไฟล์เดิมพร้อมแสดง Diff เขียว/แดง", tab: "agent", text: "เพิ่ม JSDoc ภาษาไทยสั้นๆ หน้าฟังก์ชันหลักในไฟล์ที่แนบ โดยไม่เปลี่ยน logic เดิม" },
      { badge: "Team", title: "วางแผนฟีเจอร์ครบทีม", desc: "โหมด Team ให้ Product + Engineering + QA วางแผน", tab: "team", text: "ช่วยวางสเปก โครงสร้างไฟล์ และแผนทดสอบสำหรับเพิ่มฟีเจอร์ใหม่ในโปรเจกต์นี้" }
    ];

    let allFiles = [];
    let selectedFiles = [];
    let activeSelection = null;
    let openTabs = [];
    let activeTabKey = null;
    let activeAiTab = "agent";
    let activeRunId = null;
    let pollTimer = null;
    let projectsCache = [];
    let currentProjectPath = "";
    let availableVerifyScripts = [];
    let verifyRunning = false;
    let lastFailedVerify = null;
    let autoFixCount = 0;
    const MAX_AUTO_FIX = 2;

    function setVerifyDrawerOpen(open) {
      const drawer = document.getElementById("verifyDrawer");
      const toggle = document.getElementById("toggleVerifyBtn");
      if (!drawer || !toggle) return;
      drawer.classList.toggle("collapsed", !open);
      toggle.innerHTML = open ? "&#x25be;" : "&#x25b4;";
    }

    function updateVerifyButtons() {
      document.querySelectorAll("[data-verify]").forEach((b) => {
        const act = b.getAttribute("data-verify");
        b.disabled = verifyRunning || !availableVerifyScripts.includes(act);
      });
      const fixBtn = document.getElementById("aiFixErrBtn");
      if (!fixBtn) return;
      if (lastFailedVerify && !verifyRunning) {
        fixBtn.style.display = "";
        fixBtn.disabled = autoFixCount >= MAX_AUTO_FIX;
        fixBtn.textContent = autoFixCount >= MAX_AUTO_FIX
          ? ("ครบโควต้า Auto-Fix (" + MAX_AUTO_FIX + "/" + MAX_AUTO_FIX + ")")
          : ("ให้ AI แก้ Error นี้ (" + autoFixCount + "/" + MAX_AUTO_FIX + ")");
      } else {
        fixBtn.style.display = "none";
      }
    }

    async function loadVerifyScripts() {
      try {
        const res = await fetch("/api/verify/scripts");
        const d = await res.json();
        availableVerifyScripts = Array.isArray(d.scripts) ? d.scripts : [];
      } catch {
        availableVerifyScripts = [];
      }
      updateVerifyButtons();
    }

    async function runVerify(action) {
      if (verifyRunning) return;
      setVerifyDrawerOpen(true);
      verifyRunning = true;
      updateVerifyButtons();
      const badge = document.getElementById("verifyStatusBadge");
      const outEl = document.getElementById("verifyOutput");
      if (badge) {
        badge.style.display = "";
        badge.className = "badge b-run";
        badge.textContent = "กำลังรัน " + action + "...";
      }
      if (outEl) outEl.textContent = "$ npm run " + action + String.fromCharCode(10) + "กำลังรันคำสั่ง...";
      try {
        const res = await fetch("/api/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action })
        });
        const d = await res.json().catch(() => ({}));
        const sec = ((d.durationMs || 0) / 1000).toFixed(1) + "s";
        if (res.ok && d.ok) {
          lastFailedVerify = null;
          autoFixCount = 0;
          if (badge) { badge.className = "badge b-ok"; badge.textContent = "ผ่าน (" + sec + ")"; }
        } else {
          lastFailedVerify = { action, command: d.command || ("npm run " + action), output: d.output || d.error || "Unknown error" };
          if (badge) { badge.className = "badge b-err"; badge.textContent = "ผิดพลาด (" + sec + ")"; }
        }
        if (outEl) {
          outEl.textContent = "$ " + (d.command || ("npm run " + action)) + String.fromCharCode(10) + (d.output || d.error || "");
          outEl.scrollTop = outEl.scrollHeight;
        }
      } catch {
        if (badge) { badge.className = "badge b-err"; badge.textContent = "เชื่อมต่อไม่ได้"; }
        if (outEl) outEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
      } finally {
        verifyRunning = false;
        updateVerifyButtons();
      }
    }

    async function triggerAiFix() {
      if (!lastFailedVerify || autoFixCount >= MAX_AUTO_FIX) return;
      autoFixCount += 1;
      updateVerifyButtons();
      const tail = (lastFailedVerify.output || "").slice(-2400);
      const prompt = "คำสั่ง " + lastFailedVerify.command + " รันไม่ผ่าน ช่วยวิเคราะห์สาเหตุและสร้าง patches[] แก้ไขให้ผ่านโดยไม่ทำลาย logic เดิม:" + String.fromCharCode(10, 10) + tail;
      setAiTab("agent");
      const inp = document.getElementById("goalInput");
      if (inp) inp.value = prompt;
      await submitGoal();
    }

    function esc(s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function extBadge(name) {
      const ext = (name.split(".").pop() || "").toLowerCase();
      if (ext === "ts" || ext === "tsx") return '<span class="ext-tag ext-ts">TS</span>';
      if (ext === "js" || ext === "mjs" || ext === "cjs") return '<span class="ext-tag ext-js">JS</span>';
      if (ext === "json") return '<span class="ext-tag ext-json">JSON</span>';
      if (ext === "md") return '<span class="ext-tag ext-md">MD</span>';
      if (ext === "yaml" || ext === "yml") return '<span class="ext-tag ext-yaml">YML</span>';
      return '<span class="ext-tag ext-other">' + esc((ext || "FILE").slice(0, 4).toUpperCase()) + '</span>';
    }

    function statusBadge(st) {
      const m = STATUS_META[st] || { label: st || "-", cls: "b-run" };
      return '<span class="badge ' + m.cls + '">' + esc(m.label) + '</span>';
    }

    function presetForAiTab(tab) {
      if (tab === "agent") return AVAILABLE_PRESETS.includes("code") ? "code" : "core";
      if (tab === "ask") return AVAILABLE_PRESETS.includes("review") ? "review" : "core";
      return "core";
    }

    function hasDirtyTabs() {
      return openTabs.some((t) => t.kind === "file" && t.content !== t.savedContent);
    }

    
    
    let inlineEditState = { open: false, path: "", selection: null, runId: null, pollTimer: null, readyPatch: null };

    function detectLang(filePath) {
      const ext = (String(filePath || "").split(".").pop() || "").toLowerCase();
      if (["ts", "tsx", "js", "jsx", "mjs", "cjs"].includes(ext)) return "js";
      if (ext === "json") return "json";
      if (ext === "css" || ext === "scss") return "css";
      if (ext === "html" || ext === "htm" || ext === "xml" || ext === "svg") return "html";
      if (ext === "md" || ext === "markdown") return "md";
      if (ext === "yaml" || ext === "yml") return "yaml";
      return "plain";
    }

    function highlightCode(code, filePath) {
      const src = String(code == null ? "" : code);
      const lang = detectLang(filePath);
      const spec = HL_PATTERNS[lang];
      if (!spec) return esc(src);
      const rx = new RegExp(spec.source, spec.flags);

      let out = "";
      let last = 0;
      let m;
      while ((m = rx.exec(src)) !== null) {
        if (m.index > last) out += esc(src.slice(last, m.index));
        const tok = m[0];
        const ch = tok.charAt(0);
        const isDigit = ch >= "0" && ch <= "9";
        const isUpper = ch >= "A" && ch <= "Z";
        let cls = "";
        if (lang === "js") {
          if (tok.startsWith("//") || tok.startsWith("/*")) cls = "tok-com";
          else if (ch === '"' || ch === "'") cls = "tok-str";
          else if (isDigit || tok === "true" || tok === "false" || tok === "null" || tok === "undefined") cls = "tok-num";
          else if (JS_KW_SET.has(tok)) cls = "tok-kw";
          else if (isUpper) cls = "tok-type";
          else cls = "tok-fn";
        } else if (lang === "json") {
          if (tok.endsWith(":")) cls = "tok-fn";
          else if (ch === '"') cls = "tok-str";
          else cls = "tok-num";
        } else if (lang === "css") {
          if (tok.startsWith("/*")) cls = "tok-com";
          else if (ch === '"' || ch === "'") cls = "tok-str";
          else if (ch === "@") cls = "tok-kw";
          else if (ch === "#" || isDigit) cls = "tok-num";
          else if (tok.startsWith("--")) cls = "tok-type";
          else cls = "tok-fn";
        } else if (lang === "html") {
          if (tok.startsWith("<!--")) cls = "tok-com";
          else if (ch === "<" || tok.endsWith(">")) cls = "tok-type";
          else if (ch === '"' || ch === "'") cls = "tok-str";
          else cls = "tok-fn";
        } else if (lang === "md") {
          if (ch === "#") cls = "tok-kw";
          else if (tok.startsWith("**")) cls = "tok-fn";
          else cls = "tok-num";
        } else if (lang === "yaml") {
          if (ch === "#") cls = "tok-com";
          else if (ch === '"' || ch === "'") cls = "tok-str";
          else if (isDigit || tok === "true" || tok === "false" || tok === "null") cls = "tok-num";
          else cls = "tok-fn";
        }
        out += cls ? ('<span class="' + cls + '">' + esc(tok) + '</span>') : esc(tok);
        last = rx.lastIndex;
        if (m.index === rx.lastIndex) rx.lastIndex += 1;
      }
      if (last < src.length) out += esc(src.slice(last));
      return out;
    }

    function closeInlineEdit() {
      if (inlineEditState.pollTimer) {
        clearTimeout(inlineEditState.pollTimer);
        inlineEditState.pollTimer = null;
      }
      inlineEditState = { open: false, path: "", selection: null, runId: null, pollTimer: null, readyPatch: null };
      const bar = document.getElementById("inlineEditBar");
      const diffWrap = document.getElementById("ieDiffWrap");
      const footer = document.getElementById("ieFooter");
      if (bar) bar.classList.remove("open");
      if (diffWrap) { diffWrap.classList.remove("show"); diffWrap.innerHTML = ""; }
      if (footer) footer.classList.remove("show");
    }

    function openInlineEdit() {
      const tab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
      if (!tab) return;
      const ta = document.getElementById("codeTextarea");
      const sel = ta ? computeLineSelection(ta.value, ta.selectionStart, ta.selectionEnd) : null;
      closeInlineEdit();
      inlineEditState.open = true;
      inlineEditState.path = tab.path;
      inlineEditState.selection = sel;
      const bar = document.getElementById("inlineEditBar");
      const scopeEl = document.getElementById("ieScope");
      const inp = document.getElementById("ieInput");
      if (scopeEl) {
        scopeEl.textContent = sel ? (tab.path + " • L" + sel.startLine + "-" + sel.endLine) : (tab.path + " • ทั้งไฟล์");
      }
      if (bar) bar.classList.add("open");
      if (inp) { inp.value = ""; inp.focus(); }
    }

    async function pollInlineEditRun(runId) {
      if (!inlineEditState.open || inlineEditState.runId !== runId) return;
      const statusEl = document.getElementById("ieStatus");
      const diffWrap = document.getElementById("ieDiffWrap");
      const footer = document.getElementById("ieFooter");
      const acceptBtn = document.getElementById("ieAcceptBtn");
      try {
        const res = await fetch("/api/runs/" + encodeURIComponent(runId));
        if (!res.ok || !inlineEditState.open || inlineEditState.runId !== runId) return;
        const d = await res.json();
        const st = d.run && d.run.status;
        if (st === "running") {
          if (statusEl) statusEl.textContent = "กำลังสร้าง Inline Diff (" + ((d.run && d.run.current_squad) || "engineering") + ")...";
          inlineEditState.pollTimer = setTimeout(() => pollInlineEditRun(runId), 1100);
          return;
        }
        const pr = await fetch("/api/runs/" + encodeURIComponent(runId) + "/patches");
        if (!pr.ok || !inlineEditState.open || inlineEditState.runId !== runId) return;
        const pd = await pr.json();
        inlineEditState.readyPatch = pd;
        if (pd.count > 0 && diffWrap) {
          diffWrap.innerHTML = pd.items.map((it) =>
            '<div style="margin-bottom:8px;"><div style="font-size:11.5px;color:var(--muted);margin-bottom:4px;"><code>' + esc(it.path) + '</code> — ' + esc(it.reason) + '</div>' +
            (it.error ? ('<div style="color:var(--err);">' + esc(it.error) + '</div>') : ('<div class="diff-box">' + renderDiffLines(it.diff) + '</div>')) +
            '</div>'
          ).join("");
          diffWrap.classList.add("show");
          if (footer) footer.classList.add("show");
          if (acceptBtn) acceptBtn.disabled = !pd.ok;
          if (statusEl) statusEl.textContent = pd.ok ? ("พร้อม Accept (" + pd.count + " ไฟล์)") : "Patch มีข้อผิดพลาด";
        } else {
          if (footer) footer.classList.add("show");
          if (acceptBtn) acceptBtn.disabled = true;
          if (statusEl) statusEl.textContent = "งานเสร็จแล้วแต่ไม่มี patches[] (ดูรายละเอียดฝั่งขวา)";
        }
        loadRunDetail(runId);
      } catch {
        if (statusEl) statusEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
      }
    }

    async function submitInlineEdit() {
      const inp = document.getElementById("ieInput");
      const runBtn = document.getElementById("ieRunBtn");
      const statusEl = document.getElementById("ieStatus");
      const footer = document.getElementById("ieFooter");
      const acceptBtn = document.getElementById("ieAcceptBtn");
      if (!inp || !inlineEditState.open) return;
      const instruction = inp.value.trim();
      if (!instruction) return;
      const fence = String.fromCharCode(96).repeat(3);
      const nl = String.fromCharCode(10);
      let goal = "[Inline Edit: " + inlineEditState.path + "] " + instruction + nl + "สร้าง patches[] เฉพาะจุดที่ต้องแก้ในไฟล์นี้โดยไม่เปลี่ยนส่วนอื่น";
      if (inlineEditState.selection) {
        const sel = inlineEditState.selection;
        goal += nl + nl + "[Target Lines L" + sel.startLine + "-" + sel.endLine + "]" + nl + fence + nl + sel.text + nl + fence;
      }
      if (runBtn) runBtn.disabled = true;
      if (footer) footer.classList.add("show");
      if (acceptBtn) acceptBtn.disabled = true;
      if (statusEl) statusEl.textContent = "กำลังส่งคำสั่ง Inline Edit...";
      try {
        const res = await fetch("/api/runs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            goal: goal.slice(0, 3950),
            preset: AVAILABLE_PRESETS.includes("code") ? "code" : "core",
            mode: document.getElementById("modeSelect").value,
            focusFiles: [inlineEditState.path]
          })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && (d.runId || d.id)) {
          inlineEditState.runId = d.runId || d.id;
          pollInlineEditRun(inlineEditState.runId);
        } else {
          if (statusEl) statusEl.textContent = "ไม่สำเร็จ: " + (d.error || res.status);
        }
      } catch {
        if (statusEl) statusEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
      } finally {
        if (runBtn) runBtn.disabled = false;
      }
    }

    async function acceptInlineEdit() {
      if (!inlineEditState.open || !inlineEditState.runId) return;
      const acceptBtn = document.getElementById("ieAcceptBtn");
      const statusEl = document.getElementById("ieStatus");
      await runApplyPatches(inlineEditState.runId, acceptBtn, statusEl);
      closeInlineEdit();
    }

    function computeLineSelection(fullText, startIdx, endIdx) {
      if (startIdx == null || endIdx == null || endIdx <= startIdx) return null;
      const beforeStart = fullText.slice(0, startIdx);
      const beforeEnd = fullText.slice(0, endIdx);
      const startLine = beforeStart.split(String.fromCharCode(10)).length;
      const endLine = beforeEnd.split(String.fromCharCode(10)).length;
      const rawText = fullText.slice(startIdx, endIdx);
      if (!rawText.trim()) return null;
      const capped = rawText.length > 2200 ? (rawText.slice(0, 2200) + String.fromCharCode(10) + "...(truncated)") : rawText;
      return { startLine, endLine, text: capped };
    }

    function updateSelectionButton() {
      const btn = document.getElementById("sendSelectionBtn");
      const ta = document.getElementById("codeTextarea");
      const tab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
      if (!btn) return;
      if (!ta || !tab) {
        btn.style.display = "none";
        return;
      }
      const sel = computeLineSelection(ta.value, ta.selectionStart, ta.selectionEnd);
      if (!sel) {
        btn.style.display = "none";
        return;
      }
      btn.style.display = "";
      btn.textContent = "ส่งบรรทัด " + sel.startLine + "-" + sel.endLine + " ให้ AI (⌘L)";
    }

    function captureEditorSelection() {
      const tab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
      const ta = document.getElementById("codeTextarea");
      if (tab && !selectedFiles.includes(tab.path)) {
        selectedFiles.push(tab.path);
      }
      if (tab && ta) {
        const sel = computeLineSelection(ta.value, ta.selectionStart, ta.selectionEnd);
        if (sel) {
          activeSelection = { path: tab.path, startLine: sel.startLine, endLine: sel.endLine, text: sel.text };
        }
      }
      if (activeAiTab === "history") setAiTab("agent");
      renderFileChips();
      renderFileTree();
      const inp = document.getElementById("goalInput");
      if (inp) inp.focus();
    }

    function toggleContextFile(filePath) {
      if (selectedFiles.includes(filePath)) {
        selectedFiles = selectedFiles.filter((f) => f !== filePath);
      } else {
        selectedFiles.push(filePath);
      }
      renderFileChips();
      renderFileTree();
    }

    function renderFileChips() {
      const wrap = document.getElementById("fileChips");
      const parts = [];
      if (activeSelection) {
        parts.push(
          '<span class="chip chip-sel" title="โค้ดที่ไฮไลต์จะถูกส่งไปพร้อมคำสั่ง"><span>&#x2702; ' +
          esc(activeSelection.path) + ':L' + activeSelection.startLine + '-' + activeSelection.endLine +
          '</span><button type="button" aria-label="ล้างโค้ดที่เลือก" data-rm-sel="1">&times;</button></span>'
        );
      }
      if (selectedFiles.length) {
        for (const f of selectedFiles) {
          parts.push('<span class="chip"><span>@' + esc(f) + '</span><button type="button" aria-label="ถอดไฟล์" data-rm="' + esc(f) + '">&times;</button></span>');
        }
      } else if (!activeSelection) {
        const activeTab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
        if (activeTab) {
          parts.push('<span class="chip" style="background:var(--bg-surface-2);border-color:var(--border);color:var(--muted);" title="ส่งไฟล์ที่เปิดอยู่ตรงกลางให้ AI อัตโนมัติ">อัตโนมัติ: @' + esc(activeTab.path) + '</span>');
        }
      }
      wrap.innerHTML = parts.join("");
      wrap.querySelectorAll("[data-rm]").forEach((b) => {
        b.onclick = () => {
          const target = b.getAttribute("data-rm");
          if (target) toggleContextFile(target);
        };
      });
      const rmSel = wrap.querySelector("[data-rm-sel]");
      if (rmSel) {
        rmSel.onclick = () => { activeSelection = null; renderFileChips(); };
      }
    }

    function buildTree(paths) {
      const root = { dirs: {}, files: [] };
      for (const p of paths) {
        const parts = p.split("/");
        let node = root;
        for (let i = 0; i < parts.length - 1; i++) {
          const dir = parts[i];
          if (!node.dirs[dir]) node.dirs[dir] = { dirs: {}, files: [] };
          node = node.dirs[dir];
        }
        node.files.push({ name: parts[parts.length - 1], fullPath: p });
      }
      return root;
    }

    function renderTreeNode(node, depth) {
      let html = "";
      const dirNames = Object.keys(node.dirs).sort();
      for (const dir of dirNames) {
        const openAttr = depth < 1 ? " open" : "";
        html += '<details class="tree-dir"' + openAttr + '><summary>' + esc(dir) + '</summary><div class="tree-children">' +
          renderTreeNode(node.dirs[dir], depth + 1) + '</div></details>';
      }
      const files = node.files.slice().sort((a, b) => a.name.localeCompare(b.name));
      for (const f of files) {
        const isActive = activeTabKey === ("file:" + f.fullPath);
        const inCtx = selectedFiles.includes(f.fullPath);
        html += '<div class="tree-file-row' + (isActive ? ' active' : '') + '">' +
          '<button type="button" class="tree-file-btn" data-open="' + esc(f.fullPath) + '" title="' + esc(f.fullPath) + '">' +
          extBadge(f.name) + '<span class="tree-file-name">' + esc(f.name) + '</span></button>' +
          '<button type="button" class="tree-add-btn' + (inCtx ? ' in-ctx' : '') + '" data-ctx="' + esc(f.fullPath) + '" title="แนบ/ถอดไฟล์จากบริบท AI">' + (inCtx ? '&#x2713;' : '+') + '</button>' +
          '</div>';
      }
      return html;
    }

    function renderFileTree() {
      const q = (document.getElementById("treeSearch").value || "").trim().toLowerCase();
      const filtered = allFiles.filter((f) => !q || f.toLowerCase().includes(q));
      const countEl = document.getElementById("fileCountLabel");
      if (countEl) countEl.textContent = filtered.length ? (filtered.length + " ไฟล์") : "";
      const box = document.getElementById("treeList");
      if (!filtered.length) {
        box.innerHTML = '<div style="padding:12px 8px;color:var(--subtle);">ไม่พบไฟล์</div>';
        return;
      }
      box.innerHTML = renderTreeNode(buildTree(filtered), 0);
      box.querySelectorAll("[data-open]").forEach((b) => {
        b.onclick = () => {
          const fp = b.getAttribute("data-open");
          if (fp) openFileTab(fp);
        };
      });
      box.querySelectorAll("[data-ctx]").forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          const fp = b.getAttribute("data-ctx");
          if (fp) toggleContextFile(fp);
        };
      });
    }

    async function loadProjectFiles() {
      try {
        const res = await fetch("/api/files");
        const d = await res.json();
        const raw = Array.isArray(d) ? d : (d.files || []);
        allFiles = raw
          .map((it) => {
            if (typeof it === "string") return it;
            if (!it || typeof it !== "object") return "";
            return it.relativePath || it.path || it.relPath || it.filePath || it.file || it.name || (Object.values(it).find((v) => typeof v === "string") || "");
          })
          .filter(Boolean);
        renderFileTree();
      } catch {}
    }

    async function openFileTab(filePath) {
      const key = "file:" + filePath;
      let existing = openTabs.find((t) => t.key === key);
      if (!existing) {
        const res = await fetch("/api/file?path=" + encodeURIComponent(filePath));
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          document.getElementById("saveStatus").textContent = d.error || "เปิดไฟล์ไม่ได้";
          return;
        }
        existing = { key, kind: "file", path: d.path, title: d.path.split("/").pop() || d.path, content: d.content, savedContent: d.content };
        openTabs.push(existing);
      }
      activeTabKey = key;
      renderEditor();
      renderFileTree();
    }

    function openDiffTab(runId, patchData) {
      const key = "diff:" + runId;
      let existing = openTabs.find((t) => t.key === key);
      if (existing) {
        existing.patchData = patchData;
      } else {
        existing = { key, kind: "diff", runId, title: "Diff (" + patchData.count + ")", patchData };
        openTabs.push(existing);
      }
      activeTabKey = key;
      renderEditor();
    }

    function closeTab(key) {
      const target = openTabs.find((t) => t.key === key);
      if (target && target.kind === "file" && target.content !== target.savedContent) {
        if (!window.confirm("ไฟล์นี้ยังไม่ได้บันทึก ต้องการปิดแท็บโดยไม่บันทึกหรือไม่?")) return;
      }
      openTabs = openTabs.filter((t) => t.key !== key);
      if (activeTabKey === key) {
        activeTabKey = openTabs.length ? openTabs[openTabs.length - 1].key : null;
      }
      renderEditor();
      renderFileTree();
    }

    function updateLineNumbers(text, gutterEl) {
      const count = (text || "").split(String.fromCharCode(10)).length;
      const lines = [];
      for (let i = 1; i <= count; i++) lines.push(String(i));
      gutterEl.textContent = lines.join(String.fromCharCode(10));
    }

    async function saveActiveFile() {
      const tab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
      if (!tab) return;
      const statusEl = document.getElementById("saveStatus");
      statusEl.textContent = "กำลังบันทึก...";
      try {
        const res = await fetch("/api/file", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: tab.path, content: tab.content })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          tab.savedContent = tab.content;
          statusEl.textContent = "บันทึกแล้ว";
          renderTabs();
          setTimeout(() => { if (statusEl.textContent === "บันทึกแล้ว") statusEl.textContent = ""; }, 1800);
        } else {
          statusEl.textContent = "บันทึกไม่สำเร็จ: " + (d.error || res.status);
        }
      } catch {
        statusEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
      }
    }

    function renderTabs() {
      const tabsEl = document.getElementById("editorTabs");
      tabsEl.innerHTML = openTabs.map((t) => {
        const dirty = t.kind === "file" && t.content !== t.savedContent;
        const isAct = t.key === activeTabKey;
        return '<div role="tab" tabindex="0" aria-selected="' + (isAct ? 'true' : 'false') + '" class="tab' + (isAct ? ' active' : '') + '" data-tabkey="' + esc(t.key) + '">' +
          '<span>' + esc(t.title) + '</span>' +
          (dirty ? '<span class="dirty-dot">&#x25cf;</span>' : '') +
          '<button type="button" class="tab-close" aria-label="ปิดแท็บ" data-close="' + esc(t.key) + '">&times;</button></div>';
      }).join("");
      tabsEl.querySelectorAll("[data-tabkey]").forEach((el) => {
        const activate = () => {
          activeTabKey = el.getAttribute("data-tabkey");
          renderEditor();
          renderFileTree();
        };
        el.onclick = activate;
        el.onkeydown = (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); }
        };
      });
      tabsEl.querySelectorAll("[data-close]").forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          closeTab(b.getAttribute("data-close"));
        };
      });
    }

    function renderDiffLines(diffText) {
      return (diffText || "").split(String.fromCharCode(10)).map((line) => {
        const cls = line.startsWith("+ ") ? "diff-add" : line.startsWith("- ") ? "diff-del" : "diff-ctx";
        return '<span class="' + cls + '">' + esc(line) + '</span>';
      }).join("");
    }

    function renderEditor() {
      renderTabs();
      renderFileChips();
      const body = document.getElementById("editorBody");
      const crumb = document.getElementById("editorBreadcrumb");
      const saveBtn = document.getElementById("saveFileBtn");
      const attachBtn = document.getElementById("attachActiveBtn");
      const selBtn = document.getElementById("sendSelectionBtn");
      const ieBtn = document.getElementById("inlineEditBtn");
      if (selBtn) selBtn.style.display = "none";
      if (ieBtn) ieBtn.style.display = "none";
      const tab = openTabs.find((t) => t.key === activeTabKey);

      if (!tab) {
        saveBtn.style.display = "none";
        attachBtn.style.display = "none";
        crumb.style.display = "none";
        const cards = QUICK_PROMPTS.map((q, i) =>
          '<button type="button" class="quick-card" data-qidx="' + i + '">' +
          '<span class="quick-badge">' + esc(q.badge) + '</span>' +
          '<div class="quick-title">' + esc(q.title) + '</div>' +
          '<div class="quick-desc">' + esc(q.desc) + '</div></button>'
        ).join("");
        body.innerHTML =
          '<div class="center-empty">' +
          '<div class="hero-glow"></div>' +
          '<h1>AI Agent Team Studio</h1>' +
          '<p>เลือกไฟล์จาก Explorer ด้านซ้ายเพื่ออ่านหรือแก้โค้ด (&#x2318;S บันทึก) หรือสั่งทีม AI ด้านขวาให้ช่วยเขียนโค้ดพร้อมตรวจ Diff ก่อนเขียนลงเครื่อง</p>' +
          '<div class="quick-grid">' + cards + '</div></div>';
        body.querySelectorAll("[data-qidx]").forEach((b) => {
          b.onclick = () => {
            const q = QUICK_PROMPTS[Number(b.getAttribute("data-qidx"))];
            if (!q) return;
            setAiTab(q.tab);
            const inp = document.getElementById("goalInput");
            inp.value = q.text;
            inp.focus();
          };
        });
        return;
      }

      if (tab.kind === "file") {
        saveBtn.style.display = "";
        attachBtn.style.display = "";
        crumb.style.display = "";
        crumb.textContent = tab.path.split("/").join("  \u203a  ");
        attachBtn.onclick = () => {
          if (!selectedFiles.includes(tab.path)) toggleContextFile(tab.path);
        };
        if (ieBtn) { ieBtn.style.display = ""; ieBtn.onclick = openInlineEdit; }
        body.innerHTML = '<div class="code-wrap"><div class="gutter" id="codeGutter"></div><div class="code-stage"><pre class="code-highlight" id="codeHighlight" aria-hidden="true"></pre><textarea class="code-editor" id="codeTextarea" aria-label="ตัวแก้ไขโค้ด" spellcheck="false"></textarea></div></div>';
        const gutter = document.getElementById("codeGutter");
        const hi = document.getElementById("codeHighlight");
        const ta = document.getElementById("codeTextarea");
        const syncHighlight = () => {
          if (hi) hi.innerHTML = highlightCode(ta.value, tab.path) + String.fromCharCode(10);
        };
        ta.value = tab.content;
        updateLineNumbers(tab.content, gutter);
        syncHighlight();
        ta.addEventListener("input", () => {
          tab.content = ta.value;
          updateLineNumbers(ta.value, gutter);
          syncHighlight();
          renderTabs();
        });
        ta.addEventListener("scroll", () => {
          gutter.scrollTop = ta.scrollTop;
          if (hi) { hi.scrollTop = ta.scrollTop; hi.scrollLeft = ta.scrollLeft; }
        });
        ta.addEventListener("select", updateSelectionButton);
        ta.addEventListener("keyup", updateSelectionButton);
        ta.addEventListener("mouseup", updateSelectionButton);
        if (selBtn) selBtn.onclick = captureEditorSelection;
        ta.addEventListener("keydown", (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            saveActiveFile();
          } else if (e.key === "Tab") {
            e.preventDefault();
            const s = ta.selectionStart;
            const en = ta.selectionEnd;
            ta.value = ta.value.slice(0, s) + "  " + ta.value.slice(en);
            ta.selectionStart = ta.selectionEnd = s + 2;
            tab.content = ta.value;
            syncHighlight();
            renderTabs();
          }
        });
        return;
      }

      saveBtn.style.display = "none";
      attachBtn.style.display = "none";
      crumb.style.display = "none";
      const pd = tab.patchData;
      const canRevert = Boolean(pd.backup && pd.backup.available);
      const itemsHtml = pd.items.map((it) => {
        const inner = it.error
          ? '<div style="color:var(--err);padding:8px 0;">ข้อผิดพลาด: ' + esc(it.error) + '</div>'
          : '<div class="diff-box">' + renderDiffLines(it.diff) + '</div>';
        return '<div style="margin-bottom:18px;"><div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;"><span class="patch-badge">' +
          esc(it.action) + '</span><code>' + esc(it.path) + '</code><span style="color:var(--muted);">— ' + esc(it.reason) + '</span></div>' + inner + '</div>';
      }).join("");
      const revertBtnHtml = canRevert
        ? '<button type="button" class="btn-ghost" id="centerRevertBtn">ย้อนกลับ (Revert)</button>'
        : "";
      body.innerHTML =
        '<div class="diff-view-wrap">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:16px;">' +
        '<h2 style="margin:0;font-size:17px;">Diff Preview (' + pd.count + ' ไฟล์)</h2>' +
        '<div style="display:flex;gap:8px;">' + revertBtnHtml +
        '<button type="button" class="btn-primary" id="centerApplyBtn"' + (pd.ok ? '' : ' disabled') + '>Apply Patches (' + pd.count + ' ไฟล์)</button></div></div>' +
        '<div id="centerApplyMsg" style="margin-bottom:10px;font-size:13px;"></div>' +
        itemsHtml + '</div>';
      const applyBtn = document.getElementById("centerApplyBtn");
      if (applyBtn) {
        applyBtn.onclick = () => runApplyPatches(tab.runId, applyBtn, document.getElementById("centerApplyMsg"));
      }
      const revertBtn = document.getElementById("centerRevertBtn");
      if (revertBtn) {
        revertBtn.onclick = () => runRevertPatches(tab.runId, revertBtn, document.getElementById("centerApplyMsg"));
      }
    }

    async function syncOpenTabsAfterDiskChange(changedFiles, isRevert) {
      let activeAffected = false;
      for (const f of (changedFiles || [])) {
        const key = "file:" + f.path;
        const tab = openTabs.find((t) => t.key === key);
        if (!tab) continue;
        if ((isRevert && f.action === "create") || (!isRevert && f.action === "delete")) {
          openTabs = openTabs.filter((t) => t.key !== key);
          if (activeTabKey === key) {
            activeTabKey = openTabs.length ? openTabs[openTabs.length - 1].key : null;
            activeAffected = true;
          }
          continue;
        }
        const fr = await fetch("/api/file?path=" + encodeURIComponent(f.path));
        if (fr.ok) {
          const fd = await fr.json();
          tab.content = fd.content;
          tab.savedContent = fd.content;
          if (activeTabKey === key) activeAffected = true;
        }
      }
      if (activeAffected) {
        renderEditor();
      } else {
        renderTabs();
      }
    }

    async function refreshDiffTab(runId) {
      const key = "diff:" + runId;
      const diffTab = openTabs.find((t) => t.key === key);
      if (!diffTab) return;
      try {
        const pr = await fetch("/api/runs/" + encodeURIComponent(runId) + "/patches");
        if (pr.ok) {
          diffTab.patchData = await pr.json();
          if (activeTabKey === key) renderEditor();
        }
      } catch {}
    }

    async function runApplyPatches(runId, btnEl, msgEl) {
      if (btnEl) btnEl.disabled = true;
      if (msgEl) { msgEl.style.color = "var(--muted)"; msgEl.textContent = "กำลังเขียนไฟล์ลงโปรเจกต์..."; }
      try {
        const res = await fetch("/api/runs/" + encodeURIComponent(runId) + "/apply-patches", { method: "POST" });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          if (msgEl) {
            msgEl.style.color = "var(--ok)";
            msgEl.textContent =
              "เขียนไฟล์สำเร็จ " + d.appliedCount + " ไฟล์ (มี Backup)" +
              (d.nextSquad ? " | ขั้นต่อไป: " + d.nextSquad : "") +
              (d.nextPackPath ? " | Pack: " + d.nextPackPath : "");
          }
          await loadProjectFiles();
          await syncOpenTabsAfterDiskChange(d.files, false);
          await refreshDiffTab(runId);
          if (activeRunId === runId) await loadRunDetail(runId);
        } else {
          if (msgEl) { msgEl.style.color = "var(--err)"; msgEl.textContent = "ไม่สำเร็จ: " + (d.error || res.status); }
          if (btnEl) btnEl.disabled = false;
        }
      } catch {
        if (msgEl) { msgEl.style.color = "var(--err)"; msgEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้"; }
        if (btnEl) btnEl.disabled = false;
      }
    }

    async function runRevertPatches(runId, btnEl, msgEl) {
      if (!window.confirm("ต้องการย้อนกลับไฟล์ทั้งหมดที่ Apply จากงานนี้กลับเป็นสภาพก่อนหน้าหรือไม่?")) return;
      if (btnEl) btnEl.disabled = true;
      if (msgEl) { msgEl.style.color = "var(--muted)"; msgEl.textContent = "กำลังย้อนกลับไฟล์..."; }
      try {
        const res = await fetch("/api/runs/" + encodeURIComponent(runId) + "/revert-patches", { method: "POST" });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          if (msgEl) { msgEl.style.color = "var(--ok)"; msgEl.textContent = "ย้อนกลับไฟล์สำเร็จ " + d.revertedCount + " ไฟล์แล้ว"; }
          await loadProjectFiles();
          await syncOpenTabsAfterDiskChange(d.files, true);
          await refreshDiffTab(runId);
          if (activeRunId === runId) await loadRunDetail(runId);
        } else {
          if (msgEl) { msgEl.style.color = "var(--err)"; msgEl.textContent = "ย้อนกลับไม่สำเร็จ: " + (d.error || res.status); }
          if (btnEl) btnEl.disabled = false;
        }
      } catch {
        if (msgEl) { msgEl.style.color = "var(--err)"; msgEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้"; }
        if (btnEl) btnEl.disabled = false;
      }
    }

    function setAiTab(tab) {
      activeAiTab = tab;
      document.querySelectorAll(".ai-tab").forEach((b) => {
        const isAct = b.getAttribute("data-tab") === tab;
        b.classList.toggle("active", isAct);
        b.setAttribute("aria-selected", isAct ? "true" : "false");
      });
      if (tab === "history") {
        renderHistoryList();
      } else if (activeRunId) {
        loadRunDetail(activeRunId);
      } else {
        renderAiEmpty();
      }
    }

    function renderAiEmpty() {
      const box = document.getElementById("aiScroll");
      const modeDesc = activeAiTab === "agent"
        ? "โหมด Agent: สั่งสร้างหรือแก้โค้ดได้เลย ระบบจะแสดง Diff ให้ตรวจก่อนเขียนจริงทุกครั้ง"
        : activeAiTab === "ask"
          ? "โหมด Ask: ถาม-ตอบและรีวิวโค้ดอย่างเดียว โดยไม่แก้ไฟล์ในโปรเจกต์"
          : "โหมด Team: ให้ทีม Product + Engineering + QA ช่วยวางแผนครบชุด";
      box.innerHTML = '<div style="padding:14px;color:var(--muted);font-size:13px;line-height:1.65;">' + esc(modeDesc) + '</div>';
    }

    async function renderHistoryList() {
      const box = document.getElementById("aiScroll");
      try {
        const res = await fetch("/api/runs");
        const d = await res.json();
        const runs = Array.isArray(d) ? d : (d.runs || []);
        if (!runs.length) {
          box.innerHTML = '<div style="padding:14px;color:var(--muted);">ยังไม่มีประวัติงานในโปรเจกต์นี้</div>';
          return;
        }
        box.innerHTML = runs.map((r) =>
          '<button type="button" class="run-item' + (r.id === activeRunId ? ' active' : '') + '" data-rid="' + esc(r.id) + '">' +
          '<div class="run-top"><span>' + esc(r.preset || "core") + '</span>' + statusBadge(r.status) + '</div>' +
          '<div class="run-goal">' + esc(r.goal) + '</div></button>'
        ).join("");
        box.querySelectorAll("[data-rid]").forEach((b) => {
          b.onclick = () => {
            const rid = b.getAttribute("data-rid");
            if (rid) {
              activeAiTab = "agent";
              document.querySelectorAll(".ai-tab").forEach((t) => {
                const isA = t.getAttribute("data-tab") === "agent";
                t.classList.toggle("active", isA);
                t.setAttribute("aria-selected", isA ? "true" : "false");
              });
              loadRunDetail(rid);
            }
          };
        });
      } catch {}
    }

    function renderStepMini(step, isHero) {
      const h = step.handoff || {};
      const title = SQUAD_LABELS[step.squad] || step.squad;
      const summary = h.summary || step.summary || "";
      const stats = ((step.latency_ms || 0) / 1000).toFixed(1) + "s";
      const cls = isHero ? "hero-card" : "user-bubble";
      return '<div class="' + cls + '" style="' + (isHero ? '' : 'font-weight:400;font-size:12.5px;') + '">' +
        '<div class="hero-head"><span class="hero-role">' + esc(title) + '</span><span class="hero-stats">' + esc(stats) + '</span></div>' +
        '<div class="hero-summary">' + esc(summary) + '</div></div>';
    }

    async function loadRunDetail(runId) {
      activeRunId = runId;
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
      const res = await fetch("/api/runs/" + encodeURIComponent(runId));
      if (!res.ok || activeRunId !== runId) return;
      const d = await res.json();
      if (activeRunId !== runId) return;
      const r = d.run;
      const steps = Array.isArray(d.steps) ? d.steps : [];

      let stepsHtml = "";
      if (steps.length > 1) {
        const earlier = steps.slice(0, steps.length - 1);
        const hero = steps[steps.length - 1];
        stepsHtml =
          '<details class="process-box"><summary>ขั้นตอนก่อนหน้า (' + earlier.length + ') &#x25be;</summary>' +
          '<div class="process-inner">' + earlier.map((s) => renderStepMini(s, false)).join("") + '</div></details>' +
          renderStepMini(hero, true);
      } else if (steps.length === 1) {
        stepsHtml = renderStepMini(steps[0], true);
      }

      const liveHtml = r.status === "running"
        ? '<div class="user-bubble" style="font-weight:500;">กำลังทำงาน (' + esc(r.current_squad || "processing") + ')...</div>'
        : "";
      const approveHtml = r.status === "awaiting_approval"
        ? '<div style="display:flex;gap:8px;"><button id="approveBtn" class="btn-primary" style="flex:1;">อนุมัติ</button><button id="rejectBtn" class="btn-ghost" style="flex:1;">ไม่อนุมัติ</button></div>'
        : "";

      const box = document.getElementById("aiScroll");
      box.innerHTML =
        '<div class="user-bubble">' + esc(r.goal) + ' <div style="margin-top:6px;">' + statusBadge(r.status) + '</div></div>' +
        stepsHtml +
        '<div id="aiPatchSlot"></div>' +
        liveHtml +
        approveHtml;

      const decide = async (decision) => {
        await fetch("/api/runs/" + encodeURIComponent(runId) + "/approve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision, note: "Decided via Studio IDE" })
        });
        loadRunDetail(runId);
      };
      const ab = document.getElementById("approveBtn");
      const rb = document.getElementById("rejectBtn");
      if (ab) ab.onclick = () => decide("approved");
      if (rb) rb.onclick = () => decide("rejected");

      (async () => {
        const slot = document.getElementById("aiPatchSlot");
        if (!slot) return;
        try {
          const pr = await fetch("/api/runs/" + encodeURIComponent(runId) + "/patches");
          if (!pr.ok || activeRunId !== runId) return;
          const pd = await pr.json();
          if (activeRunId !== runId) return;
          if (!pd.count) return;
          const canRevert = Boolean(pd.backup && pd.backup.available);
          const canApply = r.status === "approved" && Boolean(r.current_squad);
          const wasReverted = Boolean(pd.backup && pd.backup.revertedAt);
          const statusLabel = canRevert
            ? "Apply แล้ว (มี Backup)"
            : wasReverted
              ? "ย้อนกลับแล้ว"
              : !canApply
                ? "รออนุมัติก่อน Apply"
                : (pd.ok ? "พร้อม Apply" : "มี Error");
          const rows = pd.items.map((it) =>
            '<div class="patch-row"><span><span class="patch-badge">' + esc(it.action) + '</span> <code>' + esc(it.path) + '</code></span>' +
            '<button type="button" class="btn-ghost" data-viewdiff="1" style="min-height:26px;padding:0 8px;">ดู Diff</button></div>'
          ).join("");
          const revertBtnHtml = canRevert
            ? '<button type="button" class="btn-ghost" id="aiRevertBtn">ย้อนกลับ</button>'
            : "";
          slot.innerHTML =
            '<div class="patch-card">' +
            '<div class="patch-card-head"><span>Code Changes (' + pd.count + ' ไฟล์)</span><span>' + statusLabel + '</span></div>' +
            rows +
            '<div class="patch-actions"><span id="aiApplyMsg" style="font-size:12px;color:var(--muted);">' + (canRevert ? "กดย้อนกลับเพื่อคืนไฟล์เดิมได้" : "ตรวจ Diff ตรงกลางก่อนกด") + '</span>' +
            '<div style="display:flex;gap:6px;">' + revertBtnHtml +
            '<button type="button" class="btn-primary" id="aiApplyBtn"' + (pd.ok && canApply ? '' : ' disabled') + '>Apply (' + pd.count + ')</button></div></div></div>';
          slot.querySelectorAll("[data-viewdiff]").forEach((b) => {
            b.onclick = () => openDiffTab(runId, pd);
          });
          const applyBtn = document.getElementById("aiApplyBtn");
          if (applyBtn) {
            applyBtn.onclick = () => runApplyPatches(runId, applyBtn, document.getElementById("aiApplyMsg"));
          }
          const revertBtn = document.getElementById("aiRevertBtn");
          if (revertBtn) {
            revertBtn.onclick = () => runRevertPatches(runId, revertBtn, document.getElementById("aiApplyMsg"));
          }
        } catch {}
      })();

      if (r.status === "running" && r.mode === "free") {
        pollTimer = setTimeout(() => loadRunDetail(runId), 1200);
      }
    }

    async function submitGoal() {
      const input = document.getElementById("goalInput");
      const btn = document.getElementById("sendBtn");
      const errBox = document.getElementById("composerErr");
      const rawGoal = input.value.trim();
      if (!rawGoal) return;
      const fence = String.fromCharCode(96).repeat(3);
      const nl = String.fromCharCode(10);
      let goal = rawGoal;
      if (activeSelection) {
        const snippet = nl + nl + "[Selected Code: " + activeSelection.path + " L" + activeSelection.startLine + "-" + activeSelection.endLine + "]" + nl + fence + nl + activeSelection.text + nl + fence;
        const maxUserLen = Math.max(200, 3950 - snippet.length);
        goal = (rawGoal.length > maxUserLen ? rawGoal.slice(0, maxUserLen) : rawGoal) + snippet;
      }
      errBox.classList.remove("show");
      errBox.textContent = "";

      const activeTab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
      const focusFiles = selectedFiles.length ? selectedFiles : (activeTab ? [activeTab.path] : []);
      if (activeAiTab === "history") setAiTab("agent");

      btn.disabled = true;
      try {
        const res = await fetch("/api/runs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            goal,
            preset: presetForAiTab(activeAiTab),
            mode: document.getElementById("modeSelect").value,
            focusFiles
          })
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          input.value = "";
          activeSelection = null;
          renderFileChips();
          const newId = data.runId || data.id;
          if (newId) await loadRunDetail(newId);
        } else {
          errBox.textContent = "ส่งคำสั่งไม่สำเร็จ: " + (data.error || ("HTTP " + res.status));
          errBox.classList.add("show");
        }
      } catch {
        errBox.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
        errBox.classList.add("show");
      } finally {
        btn.disabled = false;
      }
    }

    function renderProjectList() {
      const q = (document.getElementById("projectSearch").value || "").trim().toLowerCase();
      const box = document.getElementById("projectList");
      const filtered = projectsCache.filter((p) => !q || p.name.toLowerCase().includes(q) || p.path.toLowerCase().includes(q));
      if (!filtered.length) {
        box.innerHTML = '<div style="padding:10px;font-size:12.5px;color:var(--muted);">ไม่พบใน ~/Projects — กดปุ่มเปิดตาม Path ด้านล่างได้เลย</div>';
        return;
      }
      box.innerHTML = filtered.map((p) => {
        const isCurr = p.path === currentProjectPath;
        return '<button type="button" class="proj-item' + (isCurr ? ' active' : '') + '" data-path="' + esc(p.path) + '"><span>' + esc(p.name) + '</span><span style="font-size:11px;color:var(--muted);">' + (isCurr ? 'กำลังเปิด' : 'เปิด') + '</span></button>';
      }).join("");
      box.querySelectorAll("button").forEach((b) => {
        b.onclick = () => {
          const target = b.getAttribute("data-path");
          if (target) switchProject(target);
        };
      });
    }

    async function switchProject(nextPath) {
      if (hasDirtyTabs()) {
        if (!window.confirm("มีไฟล์ที่ยังไม่ได้บันทึกในโปรเจกต์ปัจจุบัน ต้องการสลับโปรเจกต์โดยไม่บันทึกหรือไม่?")) return;
      }
      const errEl = document.getElementById("projectErr");
      errEl.classList.remove("show");
      errEl.textContent = "";
      try {
        const res = await fetch("/api/project", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: nextPath })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errEl.textContent = data.error || "เปิดโปรเจกต์ไม่สำเร็จ";
          errEl.classList.add("show");
          return;
        }
        currentProjectPath = data.current.path;
        document.getElementById("activeProjectName").textContent = data.current.name;
        document.getElementById("openProjectBtn").title = data.current.path + " (คลิกเพื่อสลับโปรเจกต์)";
        selectedFiles = [];
        activeSelection = null;
        openTabs = [];
        activeTabKey = null;
        activeRunId = null;
        if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
        document.getElementById("projectModal").classList.remove("open");
        renderFileChips();
        renderEditor();
        renderAiEmpty();
        lastFailedVerify = null;
        autoFixCount = 0;
        const vb = document.getElementById("verifyStatusBadge");
        if (vb) vb.style.display = "none";
        const vo = document.getElementById("verifyOutput");
        if (vo) vo.textContent = "กด Typecheck, Test หรือ Build เพื่อตรวจโปรเจกต์ปัจจุบัน";
        await loadProjectFiles();
        await loadVerifyScripts();
      } catch {
        errEl.textContent = "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
        errEl.classList.add("show");
      }
    }

    async function openProjectModal() {
      const modal = document.getElementById("projectModal");
      const errEl = document.getElementById("projectErr");
      errEl.classList.remove("show");
      errEl.textContent = "";
      modal.classList.add("open");
      try {
        const res = await fetch("/api/projects");
        const data = await res.json();
        currentProjectPath = (data.current && data.current.path) || "";
        projectsCache = Array.isArray(data.projects) ? data.projects : [];
        renderProjectList();
      } catch {}
      document.getElementById("projectSearch").focus();
    }

    document.querySelectorAll(".ai-tab").forEach((b) => {
      b.onclick = () => setAiTab(b.getAttribute("data-tab") || "agent");
    });
    document.getElementById("sendBtn").onclick = submitGoal;
    document.getElementById("goalInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitGoal(); }
    });
    document.getElementById("saveFileBtn").onclick = saveActiveFile;
    document.getElementById("treeSearch").addEventListener("input", renderFileTree);
    document.getElementById("openProjectBtn").onclick = openProjectModal;
    document.getElementById("closeProjectModal").onclick = () => document.getElementById("projectModal").classList.remove("open");
    document.getElementById("projectModal").addEventListener("click", (e) => {
      if (e.target === document.getElementById("projectModal")) document.getElementById("projectModal").classList.remove("open");
    });
    document.getElementById("projectSearch").addEventListener("input", renderProjectList);
    document.getElementById("openCustomPathBtn").onclick = () => {
      const val = (document.getElementById("projectSearch").value || "").trim();
      if (val) switchProject(val);
    };
    document.getElementById("dockNewChatBtn").onclick = () => { activeRunId = null; setAiTab("agent"); };
    document.getElementById("dockRefreshBtn").onclick = () => { loadProjectFiles(); if (activeAiTab === "history") renderHistoryList(); };
    document.getElementById("dockThemeBtn").onclick = () => document.body.classList.toggle("light");
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (inlineEditState.open) { closeInlineEdit(); return; }
        const modal = document.getElementById("projectModal");
        if (modal && modal.classList.contains("open")) modal.classList.remove("open");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openInlineEdit();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && inlineEditState.open && inlineEditState.readyPatch && inlineEditState.readyPatch.ok) {
        e.preventDefault();
        acceptInlineEdit();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        const search = document.getElementById("treeSearch");
        if (search) { search.focus(); search.select(); }
      }
    });

    document.querySelectorAll("[data-verify]").forEach((b) => {
      b.onclick = () => {
        const act = b.getAttribute("data-verify");
        if (act) runVerify(act);
      };
    });
    const fixBtnEl = document.getElementById("aiFixErrBtn");
    if (fixBtnEl) fixBtnEl.onclick = triggerAiFix;
    const toggleTermEl = document.getElementById("toggleVerifyBtn");
    if (toggleTermEl) toggleTermEl.onclick = () => {
      const dr = document.getElementById("verifyDrawer");
      if (dr) setVerifyDrawerOpen(dr.classList.contains("collapsed"));
    };
    const dockTermEl = document.getElementById("dockTermBtn");
    if (dockTermEl) dockTermEl.onclick = () => {
      const dr = document.getElementById("verifyDrawer");
      if (dr) setVerifyDrawerOpen(dr.classList.contains("collapsed"));
    };
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        captureEditorSelection();
      } else if (e.ctrlKey && e.key === String.fromCharCode(96)) {
        e.preventDefault();
        const dr = document.getElementById("verifyDrawer");
        if (dr) setVerifyDrawerOpen(dr.classList.contains("collapsed"));
      }
    });

    const ieRunBtnEl = document.getElementById("ieRunBtn");
    if (ieRunBtnEl) ieRunBtnEl.onclick = submitInlineEdit;
    const ieCloseBtnEl = document.getElementById("ieCloseBtn");
    if (ieCloseBtnEl) ieCloseBtnEl.onclick = closeInlineEdit;
    const ieRejectBtnEl = document.getElementById("ieRejectBtn");
    if (ieRejectBtnEl) ieRejectBtnEl.onclick = closeInlineEdit;
    const ieAcceptBtnEl = document.getElementById("ieAcceptBtn");
    if (ieAcceptBtnEl) ieAcceptBtnEl.onclick = acceptInlineEdit;
    const ieInpEl = document.getElementById("ieInput");
    if (ieInpEl) ieInpEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submitInlineEdit(); }
      else if (e.key === "Escape") { e.preventDefault(); closeInlineEdit(); }
    });

    function langDisplayName(filePath) {
      if (!filePath) return "Plain Text";
      const low = String(filePath).toLowerCase();
      if (low.endsWith(".tsx")) return "TypeScript JSX";
      if (low.endsWith(".ts")) return "TypeScript";
      if (low.endsWith(".jsx")) return "JavaScript JSX";
      if (low.endsWith(".js") || low.endsWith(".mjs") || low.endsWith(".cjs")) return "JavaScript";
      if (low.endsWith(".json")) return "JSON";
      if (low.endsWith(".css")) return "CSS";
      if (low.endsWith(".html") || low.endsWith(".htm")) return "HTML";
      if (low.endsWith(".md") || low.endsWith(".markdown")) return "Markdown";
      if (low.endsWith(".yml") || low.endsWith(".yaml")) return "YAML";
      return "Plain Text";
    }

    async function loadWorkspaceStatus() {
      const branchEl = document.getElementById("sbBranch");
      if (!branchEl) return;
      try {
        const res = await fetch("/api/workspace/status");
        if (!res.ok) return;
        const data = await res.json();
        branchEl.textContent = "\u2387 " + (data.branch || "no git");
      } catch {
        branchEl.textContent = "\u2387 —";
      }
    }

    function updateStatusBar() {
      const fileEl = document.getElementById("sbFile");
      const cursorEl = document.getElementById("sbCursor");
      const langEl = document.getElementById("sbLang");
      if (!fileEl || !cursorEl || !langEl) return;
      const ed = typeof document.querySelector === "function" ? document.querySelector("#editorBody textarea.code-editor") : null;
      const activeKey = typeof activeTabKey === "string" ? activeTabKey : "";
      if (ed && activeKey && !activeKey.startsWith("diff:")) {
        const pos = typeof ed.selectionStart === "number" ? ed.selectionStart : 0;
        const before = (ed.value || "").slice(0, pos);
        const parts = before.split("\\n");
        const ln = parts.length;
        const col = parts[parts.length - 1].length + 1;
        fileEl.textContent = activeKey;
        cursorEl.textContent = "Ln " + ln + ", Col " + col;
        langEl.textContent = langDisplayName(activeKey);
      } else if (activeKey && activeKey.startsWith("diff:")) {
        fileEl.textContent = "Diff Preview";
        cursorEl.textContent = "—";
        langEl.textContent = "Diff";
      } else {
        fileEl.textContent = "พร้อมใช้งาน";
        cursorEl.textContent = "Ln 1, Col 1";
        langEl.textContent = "Plain Text";
      }
    }

    function initPaneResizers() {
      if (typeof document.querySelector !== "function") return;
      const explorer = document.querySelector(".explorer");
      const aiPane = document.querySelector(".ai-pane");
      const leftResizer = document.getElementById("leftResizer");
      const rightResizer = document.getElementById("rightResizer");
      if (!explorer || !aiPane || !leftResizer || !rightResizer) return;

      const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
      const safeStorageGet = (k) => { try { return typeof localStorage !== "undefined" ? localStorage.getItem(k) : null; } catch { return null; } };
      const safeStorageSet = (k, v) => { try { if (typeof localStorage !== "undefined") localStorage.setItem(k, String(v)); } catch {} };
      const safeStorageRemove = (k) => { try { if (typeof localStorage !== "undefined") localStorage.removeItem(k); } catch {} };

      const savedLeft = Number(safeStorageGet("aat_pane_left"));
      if (savedLeft >= 180 && savedLeft <= 420) explorer.style.width = savedLeft + "px";
      const savedRight = Number(safeStorageGet("aat_pane_right"));
      if (savedRight >= 280 && savedRight <= 560) aiPane.style.width = savedRight + "px";

      function bindResizer(handle, side) {
        handle.addEventListener("mousedown", (e) => {
          e.preventDefault();
          handle.classList.add("dragging");
          document.body.classList.add("is-resizing");
          const onMove = (ev) => {
            const winW = window.innerWidth || 1200;
            if (side === "left") {
              const otherW = aiPane.getBoundingClientRect().width || 360;
              const maxW = Math.min(420, Math.max(180, winW - otherW - 320));
              const nextW = clamp(ev.clientX, 180, maxW);
              explorer.style.width = nextW + "px";
              safeStorageSet("aat_pane_left", Math.round(nextW));
            } else {
              const otherW = explorer.getBoundingClientRect().width || 240;
              const maxW = Math.min(560, Math.max(280, winW - otherW - 320));
              const nextW = clamp(winW - ev.clientX, 280, maxW);
              aiPane.style.width = nextW + "px";
              safeStorageSet("aat_pane_right", Math.round(nextW));
            }
          };
          const onUp = () => {
            handle.classList.remove("dragging");
            document.body.classList.remove("is-resizing");
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
          };
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });

        handle.addEventListener("dblclick", () => {
          if (side === "left") {
            explorer.style.width = "";
            safeStorageRemove("aat_pane_left");
          } else {
            aiPane.style.width = "";
            safeStorageRemove("aat_pane_right");
          }
        });

        handle.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const delta = e.key === "ArrowRight" ? 16 : -16;
          if (side === "left") {
            const cur = explorer.getBoundingClientRect().width || 240;
            const nextW = clamp(cur + delta, 180, 420);
            explorer.style.width = nextW + "px";
            safeStorageSet("aat_pane_left", Math.round(nextW));
          } else {
            const cur = aiPane.getBoundingClientRect().width || 360;
            const nextW = clamp(cur - delta, 280, 560);
            aiPane.style.width = nextW + "px";
            safeStorageSet("aat_pane_right", Math.round(nextW));
          }
        });
      }

      bindResizer(leftResizer, "left");
      bindResizer(rightResizer, "right");
    }

    async function createNewFile() {
      const relPath = window.prompt("ตั้งชื่อไฟล์ใหม่ (เช่น src/utils/helper.ts):", "");
      if (!relPath || !relPath.trim()) return;
      try {
        const res = await fetch("/api/file", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: relPath.trim(), content: "" }),
        });
        const data = await res.json();
        if (!res.ok) {
          window.alert(data.error || "สร้างไฟล์ไม่สำเร็จ");
          return;
        }
        await loadProjectFiles();
        await openFileTab(data.path);
      } catch {
        window.alert("เกิดข้อผิดพลาดระหว่างสร้างไฟล์");
      }
    }

    async function renameProjectFile(oldPath) {
      const nextPath = window.prompt("เปลี่ยนชื่อหรือย้ายไฟล์:", oldPath);
      if (!nextPath || !nextPath.trim() || nextPath.trim() === oldPath) return;
      try {
        const res = await fetch("/api/file", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fromPath: oldPath, toPath: nextPath.trim() }),
        });
        const data = await res.json();
        if (!res.ok) {
          window.alert(data.error || "เปลี่ยนชื่อไฟล์ไม่สำเร็จ");
          return;
        }
        const wasOpen = openTabs.some((t) => t.key === oldPath);
        if (wasOpen) closeTab(oldPath);
        await loadProjectFiles();
        if (wasOpen) await openFileTab(data.toPath);
      } catch {
        window.alert("เกิดข้อผิดพลาดระหว่างเปลี่ยนชื่อไฟล์");
      }
    }

    async function deleteProjectFile(targetPath) {
      if (!window.confirm("ต้องการลบไฟล์ " + targetPath + " ออกจากโปรเจกต์ใช่หรือไม่?")) return;
      try {
        const res = await fetch("/api/file?path=" + encodeURIComponent(targetPath), {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) {
          window.alert(data.error || "ลบไฟล์ไม่สำเร็จ");
          return;
        }
        closeTab(targetPath);
        await loadProjectFiles();
      } catch {
        window.alert("เกิดข้อผิดพลาดระหว่างลบไฟล์");
      }
    }

    function decorateTreeCrudButtons() {
      const box = document.getElementById("treeList");
      if (!box) return;
      const items = box.querySelectorAll("[data-path], [data-file]");
      items.forEach((el) => {
        if (el.querySelector(".tree-row-actions")) return;
        const fp = el.getAttribute("data-path") || el.getAttribute("data-file");
        if (!fp) return;
        const wrap = document.createElement("span");
        wrap.className = "tree-row-actions";

        const ren = document.createElement("span");
        ren.className = "tree-act-btn";
        ren.setAttribute("role", "button");
        ren.setAttribute("tabindex", "0");
        ren.setAttribute("title", "เปลี่ยนชื่อไฟล์");
        ren.textContent = "\u270e";
        const onRename = (e) => { e.preventDefault(); e.stopPropagation(); renameProjectFile(fp); };
        ren.addEventListener("click", onRename);
        ren.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") onRename(e); });

        const del = document.createElement("span");
        del.className = "tree-act-btn del";
        del.setAttribute("role", "button");
        del.setAttribute("tabindex", "0");
        del.setAttribute("title", "ลบไฟล์");
        del.textContent = "\u00d7";
        const onDelete = (e) => { e.preventDefault(); e.stopPropagation(); deleteProjectFile(fp); };
        del.addEventListener("click", onDelete);
        del.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") onDelete(e); });

        wrap.appendChild(ren);
        wrap.appendChild(del);
        el.appendChild(wrap);
      });
    }

    const _origRenderFileTreeC2 = renderFileTree;
    renderFileTree = function () {
      _origRenderFileTreeC2();
      decorateTreeCrudButtons();
    };
    const _origRenderEditorC2 = renderEditor;
    renderEditor = function () {
      _origRenderEditorC2();
      updateStatusBar();
    };
    const _origSwitchProjectC2 = switchProject;
    switchProject = async function (nextPath) {
      await _origSwitchProjectC2(nextPath);
      loadWorkspaceStatus();
    };

    const newFileBtnEl = document.getElementById("newFileBtn");
    if (newFileBtnEl) newFileBtnEl.onclick = createNewFile;

    if (typeof document.addEventListener === "function") document.addEventListener("selectionchange", () => {
      if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("code-editor")) {
        updateStatusBar();
      }
    });
    if (typeof document.addEventListener === "function") document.addEventListener("keyup", (e) => {
      if (e.target && e.target.classList && e.target.classList.contains("code-editor")) updateStatusBar();
    });
    if (typeof document.addEventListener === "function") document.addEventListener("click", (e) => {
      if (e.target && e.target.classList && e.target.classList.contains("code-editor")) updateStatusBar();
    });

    let globalSearchCaseSensitive = false;
    let mentionMatches = [];
    let mentionIndex = 0;
    let mentionRange = null;

    function setExplorerTab(tab) {
      const treeEl = document.getElementById("treeList");
      const searchEl = document.getElementById("globalSearchPane");
      document.querySelectorAll(".exp-tab").forEach((b) => {
        const active = b.getAttribute("data-exp-tab") === tab;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      if (treeEl) treeEl.style.display = tab === "files" ? "" : "none";
      if (searchEl) searchEl.classList.toggle("active", tab === "search");
      if (tab === "search") {
        const inp = document.getElementById("globalSearchInput");
        if (inp) { inp.focus(); inp.select(); }
      }
    }

    async function jumpToFileLine(filePath, lineNum, queryText) {
      await openFileTab(filePath);
      setTimeout(() => {
        const ed = document.querySelector("#editorBody textarea.code-editor");
        if (!ed) return;
        const lines = (ed.value || "").split("\\n");
        const targetIdx = Math.max(0, Math.min(lines.length - 1, (lineNum || 1) - 1));
        let offset = 0;
        for (let i = 0; i < targetIdx; i++) offset += lines[i].length + 1;
        let start = offset;
        let end = offset + (lines[targetIdx] ? lines[targetIdx].length : 0);
        if (queryText) {
          const hay = globalSearchCaseSensitive ? lines[targetIdx] : lines[targetIdx].toLowerCase();
          const ndl = globalSearchCaseSensitive ? queryText : queryText.toLowerCase();
          const hit = hay.indexOf(ndl);
          if (hit !== -1) {
            start = offset + hit;
            end = start + queryText.length;
          }
        }
        ed.focus();
        ed.setSelectionRange(start, end);
        const lineHeight = 20;
        ed.scrollTop = Math.max(0, targetIdx * lineHeight - 120);
        ed.dispatchEvent(new Event("scroll"));
        updateStatusBar();
      }, 40);
    }

    async function runGlobalSearch() {
      const inp = document.getElementById("globalSearchInput");
      const meta = document.getElementById("globalSearchMeta");
      const list = document.getElementById("globalSearchResults");
      if (!inp || !meta || !list) return;
      const q = inp.value.trim();
      if (!q) {
        meta.textContent = "พิมพ์คำค้นหาแล้วกด Enter";
        list.innerHTML = "";
        return;
      }
      meta.textContent = "กำลังค้นหา...";
      try {
        const url = "/api/search?q=" + encodeURIComponent(q) + (globalSearchCaseSensitive ? "&case=1" : "");
        const res = await fetch(url);
        const data = await res.json();
        if (!res.ok) {
          meta.textContent = data.error || "ค้นหาไม่สำเร็จ";
          list.innerHTML = "";
          return;
        }
        meta.textContent = "พบ " + data.totalMatches + " จุด" + (data.truncated ? " (แสดงสูงสุด)" : "");
        if (!data.matches || data.matches.length === 0) {
          list.innerHTML = '<div style="padding:10px;font-size:12px;color:var(--muted);">ไม่พบข้อความที่ตรงกัน</div>';
          return;
        }
        list.innerHTML = data.matches
          .map((m, idx) =>
            '<button type="button" class="gsearch-item" data-gs-idx="' + idx + '">' +
              '<span class="gsearch-path">' + esc(m.path) + ':' + m.line + '</span>' +
              '<span class="gsearch-preview">' + esc(m.preview) + '</span>' +
            '</button>'
          )
          .join("");
        list.querySelectorAll(".gsearch-item").forEach((btn) => {
          btn.addEventListener("click", () => {
            const m = data.matches[Number(btn.getAttribute("data-gs-idx"))];
            if (m) jumpToFileLine(m.path, m.line, q);
          });
        });
      } catch {
        meta.textContent = "เกิดข้อผิดพลาดระหว่างค้นหา";
      }
    }

    function getIndexedProjectFiles() {
      const box = document.getElementById("treeList");
      if (!box) return [];
      const set = [];
      box.querySelectorAll("[data-path], [data-file]").forEach((el) => {
        const fp = el.getAttribute("data-path") || el.getAttribute("data-file");
        if (fp) set.push(fp);
      });
      return set;
    }

    function closeMentionMenu() {
      const menu = document.getElementById("mentionMenu");
      if (menu) menu.classList.remove("open");
      mentionMatches = [];
      mentionRange = null;
      mentionIndex = 0;
    }

    function renderMentionMenu() {
      const menu = document.getElementById("mentionMenu");
      if (!menu) return;
      if (!mentionMatches.length) {
        closeMentionMenu();
        return;
      }
      menu.innerHTML = mentionMatches
        .map((fp, idx) => {
          const parts = fp.split("/");
          const base = parts[parts.length - 1] || fp;
          const dir = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
          return '<button type="button" role="option" class="mention-item' + (idx === mentionIndex ? ' active' : '') + '" data-m-idx="' + idx + '">' +
            '<span>@' + esc(base) + '</span>' +
            '<span class="mention-sub">' + esc(dir) + '</span>' +
          '</button>';
        })
        .join("");
      menu.classList.add("open");
      menu.querySelectorAll(".mention-item").forEach((btn) => {
        btn.addEventListener("mousedown", (e) => {
          e.preventDefault();
          applyMentionSelection(Number(btn.getAttribute("data-m-idx")));
        });
      });
    }

    function applyMentionSelection(idx) {
      const inp = document.getElementById("goalInput");
      const fp = mentionMatches[idx];
      if (!inp || !fp || !mentionRange) return;
      const val = inp.value;
      const before = val.slice(0, mentionRange.start);
      const after = val.slice(mentionRange.end);
      const insert = "@" + fp + " ";
      inp.value = before + insert + after;
      const nextPos = before.length + insert.length;
      inp.focus();
      inp.setSelectionRange(nextPos, nextPos);
      if (typeof selectedFiles !== "undefined" && Array.isArray(selectedFiles) && !selectedFiles.includes(fp)) {
        toggleContextFile(fp);
      }
      closeMentionMenu();
    }

    function updateMentionAutocomplete() {
      const inp = document.getElementById("goalInput");
      if (!inp) return;
      const pos = typeof inp.selectionStart === "number" ? inp.selectionStart : 0;
      const before = inp.value.slice(0, pos);
      const m = before.match(/(^|\\s)@([^\\s@]*)$/);
      if (!m) {
        closeMentionMenu();
        return;
      }
      const token = (m[2] || "").toLowerCase();
      const atStart = pos - token.length - 1;
      const files = getIndexedProjectFiles();
      const scored = files
        .filter((fp) => !token || fp.toLowerCase().includes(token))
        .sort((a, b) => {
          const ab = (a.split("/").pop() || a).toLowerCase();
          const bb = (b.split("/").pop() || b).toLowerCase();
          const aHit = token && ab.startsWith(token) ? 0 : 1;
          const bHit = token && bb.startsWith(token) ? 0 : 1;
          return aHit - bHit || a.localeCompare(b);
        })
        .slice(0, 8);
      mentionMatches = scored;
      mentionIndex = 0;
      mentionRange = { start: atStart, end: pos };
      renderMentionMenu();
    }

    document.querySelectorAll(".exp-tab").forEach((btn) => {
      btn.addEventListener("click", () => setExplorerTab(btn.getAttribute("data-exp-tab") || "files"));
    });

    const gsInpEl = document.getElementById("globalSearchInput");
    if (gsInpEl) {
      gsInpEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); runGlobalSearch(); }
        else if (e.key === "Escape") { setExplorerTab("files"); }
      });
    }
    const gsCaseEl = document.getElementById("globalSearchCaseBtn");
    if (gsCaseEl) {
      gsCaseEl.addEventListener("click", () => {
        globalSearchCaseSensitive = !globalSearchCaseSensitive;
        gsCaseEl.classList.toggle("active", globalSearchCaseSensitive);
        gsCaseEl.setAttribute("aria-pressed", globalSearchCaseSensitive ? "true" : "false");
        if (gsInpEl && gsInpEl.value.trim()) runGlobalSearch();
      });
    }

    const goalInpC3 = document.getElementById("goalInput");
    if (goalInpC3) {
      goalInpC3.addEventListener("input", updateMentionAutocomplete);
      goalInpC3.addEventListener("blur", () => setTimeout(closeMentionMenu, 120));
      goalInpC3.addEventListener("keydown", (e) => {
        const menu = document.getElementById("mentionMenu");
        if (!menu || !menu.classList.contains("open") || !mentionMatches.length) return;
        if (e.key === "ArrowDown") {
          e.preventDefault();
          e.stopImmediatePropagation();
          mentionIndex = (mentionIndex + 1) % mentionMatches.length;
          renderMentionMenu();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          e.stopImmediatePropagation();
          mentionIndex = (mentionIndex - 1 + mentionMatches.length) % mentionMatches.length;
          renderMentionMenu();
        } else if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          e.stopImmediatePropagation();
          applyMentionSelection(mentionIndex);
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopImmediatePropagation();
          closeMentionMenu();
        }
      }, true);
    }

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === "f" || e.key === "F")) {
        e.preventDefault();
        const ed = document.querySelector("#editorBody textarea.code-editor");
        let prefill = "";
        if (ed && ed.selectionEnd > ed.selectionStart) {
          prefill = ed.value.slice(ed.selectionStart, ed.selectionEnd).split("\\n")[0].trim();
        }
        setExplorerTab("search");
        if (prefill && gsInpEl) {
          gsInpEl.value = prefill;
          runGlobalSearch();
        }
      }
    });

    async function openGitDiffPreview(filePath) {
      const body = document.getElementById("editorBody");
      const crumb = document.getElementById("editorBreadcrumb");
      if (!body) return;
      try {
        const res = await fetch("/api/git/diff?path=" + encodeURIComponent(filePath));
        const data = await res.json();
        if (!res.ok) {
          window.alert(data.error || "ดึง Git Diff ไม่สำเร็จ");
          return;
        }
        if (crumb) {
          crumb.style.display = "block";
          crumb.textContent = "Git Diff: " + filePath;
        }
        const diffHtml = data.diff
          ? renderDiffLines(data.diff)
          : '<div style="color:var(--muted);font-size:13px;">ไม่มีความเปลี่ยนแปลงในไฟล์นี้</div>';
        body.innerHTML =
          '<div class="diff-view-wrap">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">' +
              '<strong>Git Diff — ' + esc(filePath) + '</strong>' +
              '<button type="button" class="btn-ghost" id="gitOpenFileBtn">เปิดไฟล์แก้ไข</button>' +
            '</div>' +
            '<div class="diff-box">' + diffHtml + '</div>' +
          '</div>';
        const openBtn = document.getElementById("gitOpenFileBtn");
        if (openBtn) openBtn.onclick = () => openFileTab(filePath);
      } catch {
        window.alert("เกิดข้อผิดพลาดระหว่างโหลด Git Diff");
      }
    }

    async function loadGitStatus() {
      const listEl = document.getElementById("gitFileList");
      const badgeEl = document.getElementById("gitCountBadge");
      const msgEl = document.getElementById("gitMsg");
      const branchEl = document.getElementById("sbBranch");
      try {
        const res = await fetch("/api/git/status");
        if (!res.ok) return;
        const data = await res.json();
        if (branchEl && data.branch) branchEl.textContent = "\u2387 " + data.branch;
        const count = Array.isArray(data.files) ? data.files.length : 0;
        if (badgeEl) {
          badgeEl.textContent = String(count);
          badgeEl.style.display = count > 0 ? "inline-block" : "none";
        }
        if (!listEl) return;
        if (!data.isRepo) {
          listEl.innerHTML = '<div style="padding:10px;font-size:12px;color:var(--muted);">โปรเจกต์นี้ยังไม่ได้เริ่มต้น Git</div>';
          return;
        }
        if (count === 0) {
          listEl.innerHTML = '<div style="padding:10px;font-size:12px;color:var(--muted);">Working tree สะอาด ไม่มีไฟล์ค้าง Commit</div>';
          return;
        }
        listEl.innerHTML = data.files
          .map((f, idx) => {
            const stCls = f.status === "?" ? "st-U" : ("st-" + f.status);
            return '<button type="button" class="git-item" data-git-idx="' + idx + '" title="คลิกเพื่อดู Git Diff">' +
              '<span class="git-st ' + esc(stCls) + '">' + esc(f.status) + '</span>' +
              '<span class="git-path">' + esc(f.path) + '</span>' +
            '</button>';
          })
          .join("");
        listEl.querySelectorAll(".git-item").forEach((btn) => {
          btn.addEventListener("click", () => {
            const f = data.files[Number(btn.getAttribute("data-git-idx"))];
            if (f) openGitDiffPreview(f.path);
          });
        });
        if (msgEl && !msgEl.textContent) {
          msgEl.textContent = "พบ " + count + " ไฟล์ที่เปลี่ยนแปลง";
        }
      } catch {
        if (listEl) listEl.innerHTML = '<div style="padding:10px;font-size:12px;color:var(--muted);">โหลดสถานะ Git ไม่สำเร็จ</div>';
      }
    }

    async function runGitCommit() {
      const inp = document.getElementById("gitCommitMsg");
      const btn = document.getElementById("gitCommitBtn");
      const msgEl = document.getElementById("gitMsg");
      if (!inp || !btn || !msgEl) return;
      const message = inp.value.trim();
      if (!message) {
        msgEl.textContent = "กรุณาพิมพ์ข้อความ Commit ก่อน";
        inp.focus();
        return;
      }
      btn.disabled = true;
      msgEl.textContent = "กำลัง Commit...";
      try {
        const res = await fetch("/api/git/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message }),
        });
        const data = await res.json();
        if (!res.ok) {
          msgEl.textContent = data.error || "Commit ไม่สำเร็จ";
        } else {
          inp.value = "";
          msgEl.textContent = "Commit สำเร็จ (" + (data.commitHash || "ok") + ")";
          await loadGitStatus();
          loadWorkspaceStatus();
        }
      } catch {
        msgEl.textContent = "เกิดข้อผิดพลาดระหว่าง Commit";
      } finally {
        btn.disabled = false;
      }
    }

    const _origSetExplorerTabC4 = setExplorerTab;
    setExplorerTab = function (tab) {
      _origSetExplorerTabC4(tab);
      const gitEl = document.getElementById("gitPane");
      if (gitEl) gitEl.classList.toggle("active", tab === "git");
      if (tab === "git") loadGitStatus();
    };

    const _origSwitchProjectC4 = switchProject;
    switchProject = async function (nextPath) {
      await _origSwitchProjectC4(nextPath);
      loadGitStatus();
    };

    const _origSaveActiveFileC4 = saveActiveFile;
    saveActiveFile = async function () {
      await _origSaveActiveFileC4();
      loadGitStatus();
    };

    const gitCommitBtnEl = document.getElementById("gitCommitBtn");
    if (gitCommitBtnEl) gitCommitBtnEl.onclick = runGitCommit;
    const gitRefreshBtnEl = document.getElementById("gitRefreshBtn");
    if (gitRefreshBtnEl) gitRefreshBtnEl.onclick = () => {
      const msgEl = document.getElementById("gitMsg");
      if (msgEl) msgEl.textContent = "";
      loadGitStatus();
    };
    const gitMsgInpEl = document.getElementById("gitCommitMsg");
    if (gitMsgInpEl) {
      gitMsgInpEl.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
          e.preventDefault();
          runGitCommit();
        }
      });
    }

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === "g" || e.key === "G")) {
        e.preventDefault();
        setExplorerTab("git");
      }
    });

    initPaneResizers();
    renderFileChips();
    renderEditor();
    renderAiEmpty();
    loadProjectFiles();
    loadVerifyScripts();
    loadWorkspaceStatus();
    loadGitStatus();
  `;
}
