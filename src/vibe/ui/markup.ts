const escServer = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));

export function renderVibeMarkup(params: { repoName: string; modelName: string }): string {
  return `</head>
<body>
<header role="banner">
  <div class="crumb">
    <div class="mark" aria-hidden="true">▲</div>
    <button id="wsBtn" class="ws-btn" type="button" title="สลับโฟลเดอร์โปรเจกต์เป้าหมาย"><span class="repo-name" id="repoNameLabel">${escServer(params.repoName)}</span><span aria-hidden="true" style="color:var(--muted);font-size:10px;">▾</span></button>
    <span class="slash">/</span>
    <strong>Vibe Studio</strong>
    <span class="badge blue">Review-First</span>
  </div>
  <div class="meta">
    <span class="badge" id="headerState"><span class="state-dot ready" id="headerDot"></span><span id="headerStateText">Ready</span></span>
    <span class="badge">${escServer(params.modelName)}</span>
    <button id="paletteBtn" class="ghost sm" type="button" title="Quick Open (⌘P) · Commands (⌘⇧P)" aria-label="Open command palette">⌘P</button>
    <button id="themeBtn" class="ghost sm" type="button" aria-label="สลับธีม Light/Dark">Light</button>
    <button id="sidebarToggleBtn" class="ghost sm" type="button" title="Toggle AI Panel (⌘B)" aria-label="Toggle AI Panel">◨</button>
  </div>
</header>

<main>
  <nav class="rail" id="rail" role="tablist" aria-orientation="vertical" aria-label="Views">
  <button class="rail-btn" type="button" role="tab" tabindex="0" aria-selected="true" data-tab="files" id="tabFiles" data-label="Files" aria-label="Files"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg></button>
  <button class="rail-btn" type="button" role="tab" tabindex="-1" aria-selected="false" data-tab="diffs" id="tabDiffs" data-label="Diffs" aria-label="Diffs (0)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v8M8 8h8M8 18h8"/></svg><span class="rail-badge" id="diffBadge" hidden>0</span></button>
  <button class="rail-btn push" type="button" role="tab" tabindex="-1" aria-selected="false" data-tab="sessions" id="tabSessions" data-label="Sessions" aria-label="Sessions"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button>
  </nav>
  <section class="right" aria-label="Workspace">
    <div class="topbar">
      <span class="view-title" id="viewTitle">Files</span>
      <div class="tab-tools" id="diffTools" style="visibility:hidden;">
        <div class="seg" role="group" aria-label="Diff layout">
          <button type="button" id="viewUnified" class="active">Unified</button>
          <button type="button" id="viewSplit">Split</button>
        </div>
        <button type="button" class="ghost sm" id="toggleAllBtn" disabled>Collapse All</button>
      </div>
    </div>

    <div class="panel" role="tabpanel" id="panel-diffs" aria-labelledby="tabDiffs">
      <div class="empty-stage">
        <div class="empty-icon" aria-hidden="true">Δ</div>
        <h2>No staged diffs yet</h2>
        <p>สั่งงานทีม AI ด้านซ้ายเพื่อให้วางแผน แก้โค้ด และตรวจสอบผลลัพธ์ — ทุกการเปลี่ยนแปลงจะถูกพักไว้ให้ตรวจที่นี่ก่อนแตะไฟล์จริง</p>
        <div class="steps">
          <span class="step-pill"><strong>1</strong>Describe</span>
          <span class="step-pill"><strong>2</strong>Review Diffs</span>
          <span class="step-pill"><strong>3</strong>Accept &amp; Verify</span>
        </div>
      </div>
    </div>

    <div class="panel panel-flush active" role="tabpanel" id="panel-files" aria-labelledby="tabFiles">
      <div class="files-layout">
        <aside class="tree-pane">
          <div class="tree-toolbar">
            <input id="fileSearch" type="search" placeholder="Filter files..." autocomplete="off" />
            <button id="treeToggleBtn" type="button" class="sm ghost" title="Expand / Collapse All">All</button>
            <button id="treeRefreshBtn" type="button" class="sm ghost" title="Refresh">↻</button>
          </div>
          <div id="fileTree" class="tree-list"><div class="empty">Loading files...</div></div>
          <div id="fileTreeMeta" class="tree-meta"></div>
        </aside>
        <section class="preview-pane">
          <div id="editorTabs" class="editor-tabs" role="tablist" aria-label="Open files"></div>
          <div id="filePreviewHead" class="preview-head">
            <span class="muted">No file selected</span>
          </div>
          <div id="filePreviewBody" class="preview-body">
            <div class="preview-empty">
              <div class="empty-icon" aria-hidden="true">⌘</div>
              <div>Click any file in the tree to inspect its contents.</div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <div class="panel" role="tabpanel" id="panel-sessions" aria-labelledby="tabSessions">
      <div class="sess-controls">
        <input id="sessSearch" class="input" type="search" placeholder="ค้นหา session หรือ prompt..." aria-label="Search sessions" />
        <div class="presets" id="sessFilters">
          <button type="button" class="chip active" data-filter="all">All</button>
          <button type="button" class="chip" data-filter="pending">pending</button>
          <button type="button" class="chip" data-filter="partial">partial</button>
          <button type="button" class="chip" data-filter="applied">applied</button>
          <button type="button" class="chip" data-filter="rejected">rejected</button>
          <button type="button" class="chip" data-filter="reverted">reverted</button>
        </div>
      </div>
      <div id="sessList" style="display:flex;flex-direction:column;gap:8px;">
        <div class="empty">Loading session history...</div>
      </div>
    </div>

    <div class="bp-resizer" id="bpResizer" role="separator" aria-orientation="horizontal" aria-label="Resize panel" aria-valuemin="120" aria-valuemax="600" aria-valuenow="240" tabindex="0"></div>
    <section class="bottom-panel open" id="bottomPanel" aria-label="Panel">
      <div class="bp-header">
        <div class="bp-tabs" id="bpTabs" role="tablist" aria-label="Panel views">
          <button class="bp-tab" type="button" role="tab" id="tabLog" data-bp="log" aria-selected="true" aria-controls="status">Activity Log<span class="bp-dot" aria-hidden="true"></span></button>
          <button class="bp-tab" type="button" role="tab" id="tabNotes" data-bp="notes" aria-selected="false" tabindex="-1" aria-controls="panel-notes">Team Notes<span class="bp-dot" aria-hidden="true"></span></button>
          <button class="bp-tab" type="button" role="tab" id="tabVerify" data-bp="verify" aria-selected="false" tabindex="-1" aria-controls="panel-verify">Verify<span class="bp-dot" aria-hidden="true"></span></button>
        </div>
        <div class="bp-tools">
          <button id="clearLogBtn" class="ghost sm" type="button">Clear</button>
          <button id="bpToggle" class="ghost sm bp-toggle" type="button" aria-expanded="true" aria-controls="bpBody" title="Toggle Panel (⌘J)" aria-label="Toggle panel">▾</button>
        </div>
      </div>
      <div class="bp-body" id="bpBody">
        <div id="status" class="feed bp-pane" role="log" aria-live="polite" data-pane="log">
          <div class="log-line muted"><span class="log-tag">●</span><span>Ready. Changes are staged for review before touching disk.</span></div>
        </div>
        <div id="panel-notes" class="bp-pane" role="tabpanel" aria-labelledby="tabNotes" data-pane="notes" hidden>
          <div class="empty">Architect plan, Reviewer verdict, and QA checklist will appear here.</div>
        </div>
        <div id="panel-verify" class="bp-pane" role="tabpanel" aria-labelledby="tabVerify" data-pane="verify" hidden>
          <div class="empty">Verification output (typecheck &amp; test) will appear here after accepting edits.</div>
        </div>
      </div>
    </section>
    <div class="action-dock" aria-label="Review actions">
      <div class="dock-info" id="dockSummary">No active changes</div>
      <div class="dock-actions">
        <button id="undoBtn" class="ghost sm" type="button" disabled>Undo</button>
        <button id="fixBtn" class="ghost sm" type="button" disabled>Auto-Fix</button>
        <button id="rejectBtn" class="danger sm" type="button" disabled>Reject</button>
        <button id="acceptBtn" class="success sm" type="button" disabled>Accept All &amp; Verify</button>
      </div>
    </div>
  </section>
  <section class="left" aria-label="Prompt Composer">
    <div class="pipeline" role="list" aria-label="Agent pipeline">
      <div class="node" id="st-architect" role="listitem"><span class="node-title"><span class="node-dot"></span>Arch</span><small>idle</small></div>
      <div class="node" id="st-builder" role="listitem"><span class="node-title"><span class="node-dot"></span>Build</span><small>idle</small></div>
      <div class="node" id="st-reviewer" role="listitem"><span class="node-title"><span class="node-dot"></span>Review</span><small>idle</small></div>
      <div class="node" id="st-qa" role="listitem"><span class="node-title"><span class="node-dot"></span>QA</span><small>idle</small></div>
    </div>

    <div class="composer-sec">
      <div class="presets" aria-label="Quick prompts">
        <button type="button" class="chip" data-preset="Refactor โค้ดส่วนที่ซับซ้อนให้กระชับและอ่านง่ายขึ้นโดยไม่เปลี่ยนพฤติกรรม">Refactor</button>
        <button type="button" class="chip" data-preset="เพิ่ม unit tests ครอบคลุม edge cases สำคัญของโมดูลที่เกี่ยวข้อง">Add tests</button>
        <button type="button" class="chip" data-preset="ตรวจสอบและแก้ bug พร้อมอธิบายสาเหตุที่พบ">Fix bug</button>
        <button type="button" class="chip" data-preset="Audit ความปลอดภัยและจุดเสี่ยงในไฟล์หลัก แล้วเสนอ patch ที่ปลอดภัยที่สุด">Security audit</button>
      </div>

      <div class="prompt-wrap">
        <div id="atMenu" class="at-menu" role="listbox" aria-label="Mention file"></div>
        <textarea id="prompt" placeholder="พิมพ์คำสั่ง หรือพิมพ์ @ เพื่อแนบไฟล์ (⌘↵ เพื่อส่ง · Esc เพื่อหยุด)..."></textarea>
      </div>

      <div class="row">
        <select id="modeSel" aria-label="Agent mode">
          <option value="team">Team · 4 agents</option>
          <option value="fast">Fast · Builder only</option>
        </select>
        <button id="runBtn" class="primary" type="button">Run</button>
        <button id="stopBtn" class="ghost" type="button" disabled>Stop</button>
        <span id="timer" class="timer">0.0s</span>
      </div>
    </div>
  </section>

</main>

<footer class="statusbar" id="statusbar" data-state="ready" role="contentinfo">
  <div class="sb-group">
    <button class="sb-item sb-remote" id="sbWorkspace" type="button" title="สลับโปรเจกต์"><span aria-hidden="true">▣</span><span id="sbWorkspaceName">${escServer(params.repoName)}</span></button>
    <span class="sb-item" id="sbState" role="status"><span class="sb-dot" aria-hidden="true"></span><span id="sbStateText">Ready</span></span>
    <span class="sb-item" id="sbDiffs" title="Staged files">Δ 0 files</span>
  </div>
  <div class="sb-group">
    <span class="sb-item" id="sbMode">Team · 4 agents</span>
    <span class="sb-item">${escServer(params.modelName)}</span>
    <button class="sb-item" id="sbPanel" type="button" title="Toggle AI Panel (⌘B)">AI Panel</button>
  </div>
</footer>

<div id="wsModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="wsModalTitle">
  <div class="modal">
    <div class="modal-h">
      <span id="wsModalTitle">Switch Target Project</span>
      <button id="wsCloseBtn" class="ghost sm" type="button" aria-label="Close">Close</button>
    </div>
    <div class="modal-b">
      <div style="font-size:12px;color:var(--text-2);">
        กำลังทำงานใน: <code id="wsCurrentPath" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--text);">...</code>
      </div>
      <div class="row">
        <input id="wsPathInput" class="input" type="text" style="flex:1;" placeholder="~/my-project หรือ /Users/.../project" aria-label="Target project path" />
        <button id="wsSwitchBtn" class="primary" type="button">Browse</button>
      </div>
      <div id="wsError" class="ws-err" role="alert"></div>
      <div style="font-size:11.5px;color:var(--muted);">Recent projects</div>
      <div id="wsRecentList" class="ws-list"></div>
    </div>
  </div>
</div>

<div id="palette" class="palette-backdrop" hidden>
  <div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
    <input id="paletteInput" class="palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="paletteList" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="พิมพ์ชื่อไฟล์ หรือพิมพ์ &gt; เพื่อใช้คำสั่ง" />
    <div id="paletteList" class="palette-list" role="listbox"></div>
    <div class="palette-foot">↑↓ เลือก · ↵ เปิด · Esc ปิด · &gt; คำสั่ง</div>
  </div>
</div>

<div id="toast" class="toast" role="status" aria-live="polite"></div>
`;
}
