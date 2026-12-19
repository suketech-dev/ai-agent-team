import { renderStudioClientScript } from "./studio-client.js";
import { STUDIO_STYLES } from "./studio-styles.js";

export function renderControlPlaneHtml(targetRepo: string, presets: string[]): string {
  const safeRepo = targetRepo
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const repoShort = safeRepo.split("/").filter(Boolean).pop() || safeRepo;
  const presetsJson = JSON.stringify(presets);

  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Agent Team — Studio IDE</title>
  <style>${STUDIO_STYLES}</style>
</head>
<body>
  <header class="topbar">
    <div class="top-left">
      <div class="brand-mark" title="AI Agent Team Studio IDE">AT</div>
      <span class="brand-name">AI Agent Team</span>
      <span class="divider-v"></span>
      <button type="button" class="project-pill" id="openProjectBtn" title="${safeRepo} (คลิกเพื่อสลับโปรเจกต์)">
        <span class="status-dot"></span>
        <span id="activeProjectName">${repoShort}</span>
        <span style="color:var(--subtle);font-size:11px;">&#x25be;</span>
      </button>
    </div>

    <input class="cmd-search" id="treeSearch" aria-label="ค้นหาไฟล์ในโปรเจกต์" placeholder="ค้นหาไฟล์ในโปรเจกต์... (&#x2318;P)" />

    <div class="top-right">
      <button type="button" class="icon-btn" id="dockTermBtn" title="เปิด/พับ Verify Terminal (Ctrl+\`)">&gt;_ Verify</button>
      <button type="button" class="icon-btn" id="dockNewChatBtn" title="เริ่มแชท AI ใหม่">+ แชทใหม่</button>
      <button type="button" class="icon-btn" id="dockRefreshBtn" title="รีเฟรชไฟล์และประวัติ">&#x21bb;</button>
      <button type="button" class="icon-btn" id="dockThemeBtn" title="สลับโหมดสว่าง / มืด">&#x25d0;</button>
    </div>
  </header>

  <div class="workspace">
    <aside class="explorer" aria-label="File Explorer">
      <div class="pane-title">
        <span>Explorer</span>
        <div class="pane-title-actions">
          <span id="fileCountLabel" style="font-weight:500;"></span>
          <button type="button" class="pane-icon-btn" id="newFileBtn" title="สร้างไฟล์ใหม่" aria-label="สร้างไฟล์ใหม่">+</button>
        </div>
      </div>
      <div class="exp-tabs" role="tablist" aria-label="โหมดแถบซ้าย">
        <button type="button" role="tab" aria-selected="true" class="exp-tab active" data-exp-tab="files">Files</button>
        <button type="button" role="tab" aria-selected="false" class="exp-tab" data-exp-tab="search" title="ค้นหาทั้งโปรเจกต์ (&#x21e7;&#x2318;F)">Search</button>
        <button type="button" role="tab" aria-selected="false" class="exp-tab" data-exp-tab="git" title="Source Control (&#x21e7;&#x2318;G)">Git<span class="git-badge" id="gitCountBadge" style="display:none;">0</span></button>
      </div>
      <div class="tree-list" id="treeList"></div>
      <div class="gsearch-pane" id="globalSearchPane" aria-label="Global Search in Files">
        <div class="gsearch-bar">
          <input class="gsearch-input" id="globalSearchInput" aria-label="ค้นหาข้อความในโปรเจกต์" placeholder="ค้นหาในทุกไฟล์... (Enter)" />
          <button type="button" class="gsearch-case" id="globalSearchCaseBtn" title="แยกตัวพิมพ์ใหญ่-เล็ก (Match Case)" aria-pressed="false">Aa</button>
        </div>
        <div class="gsearch-meta" id="globalSearchMeta">กด &#x21e7;&#x2318;F แล้วพิมพ์คำที่ต้องการค้นหา</div>
        <div class="gsearch-results" id="globalSearchResults"></div>
      </div>
      <div class="git-pane" id="gitPane" aria-label="Source Control">
        <div class="git-commit-box">
          <textarea class="git-commit-input" id="gitCommitMsg" aria-label="ข้อความ Commit" placeholder="ข้อความ Commit (เช่น feat: เพิ่มฟีเจอร์ใหม่)"></textarea>
          <div class="git-commit-actions">
            <button type="button" class="btn-primary" id="gitCommitBtn">Commit ทั้งหมด</button>
            <button type="button" class="btn-ghost" id="gitRefreshBtn" title="รีเฟรชสถานะ Git">&#x21bb;</button>
          </div>
          <div class="git-msg" id="gitMsg"></div>
        </div>
        <div class="git-list" id="gitFileList"></div>
      </div>
    </aside>
    <div class="pane-resizer" id="leftResizer" role="separator" aria-orientation="vertical" aria-label="ปรับขนาดแถบ Explorer" tabindex="0" title="ลากเพื่อปรับขนาด (ดับเบิลคลิกเพื่อรีเซ็ต)"></div>

    <main class="editor-pane" aria-label="Code Editor">
      <div class="tab-bar">
        <div class="tabs" id="editorTabs" role="tablist"></div>
        <div class="editor-actions">
          <span class="save-status" id="saveStatus"></span>
          <button type="button" class="btn-ghost" id="inlineEditBtn" style="display:none;" title="แก้ไขโค้ดตรงนี้แบบ Inline (&#x2318;K)">&#x2728; &#x2318;K</button>
          <button type="button" class="btn-ghost" id="sendSelectionBtn" style="display:none;" title="ส่งโค้ดที่ไฮไลต์ให้ AI (&#x2318;L)">&#x2702; ส่งที่เลือก (&#x2318;L)</button>
          <button type="button" class="btn-ghost" id="attachActiveBtn" style="display:none;" title="แนบไฟล์นี้ให้ AI">+ @Context</button>
          <button type="button" class="btn-primary" id="saveFileBtn" style="display:none;">บันทึก (&#x2318;S)</button>
        </div>
      </div>
      <div class="breadcrumb" id="editorBreadcrumb" style="display:none;"></div>
      <div class="editor-body" id="editorBody"></div>
      <div class="inline-edit-bar" id="inlineEditBar" role="dialog" aria-label="Inline Edit (Cmd+K)">
        <div class="ie-head">
          <span>&#x2728; Inline Edit (&#x2318;K)</span>
          <span class="ie-scope" id="ieScope"></span>
        </div>
        <div class="ie-row">
          <input class="ie-input" id="ieInput" aria-label="คำสั่งแก้ไขโค้ดแบบ Inline" placeholder="พิมพ์คำสั่งแก้โค้ดตรงนี้... (Enter เพื่อรัน, Esc ปิด)" />
          <button type="button" class="btn-primary" id="ieRunBtn">แก้โค้ด &#x21b5;</button>
          <button type="button" class="btn-ghost" id="ieCloseBtn">ปิด</button>
        </div>
        <div class="ie-diff-wrap" id="ieDiffWrap"></div>
        <div class="ie-footer" id="ieFooter">
          <span id="ieStatus" style="color:var(--muted);"></span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-ghost" id="ieRejectBtn">Reject (Esc)</button>
            <button type="button" class="btn-primary" id="ieAcceptBtn">Accept (&#x2318;&#x21b5;)</button>
          </div>
        </div>
      </div>

      <section class="verify-drawer collapsed" id="verifyDrawer" aria-label="Verify Terminal">
        <div class="term-head">
          <div class="term-left">
            <span class="term-title">Verify Terminal</span>
            <span id="verifyStatusBadge" class="badge b-run" style="display:none;"></span>
            <button type="button" class="term-btn" data-verify="typecheck">Typecheck</button>
            <button type="button" class="term-btn" data-verify="test">Test</button>
            <button type="button" class="term-btn" data-verify="build">Build</button>
          </div>
          <div class="term-right">
            <button type="button" class="term-fix-btn" id="aiFixErrBtn" style="display:none;">ให้ AI แก้ Error นี้</button>
            <button type="button" class="term-btn" id="toggleVerifyBtn" aria-label="พับหรือขยาย Verify Terminal">&#x25b4;</button>
          </div>
        </div>
        <pre class="term-output" id="verifyOutput">กด Typecheck, Test หรือ Build เพื่อตรวจโปรเจกต์ปัจจุบัน</pre>
      </section>
    </main>
    <div class="pane-resizer" id="rightResizer" role="separator" aria-orientation="vertical" aria-label="ปรับขนาดแถบ AI" tabindex="0" title="ลากเพื่อปรับขนาด (ดับเบิลคลิกเพื่อรีเซ็ต)"></div>

    <aside class="ai-pane" aria-label="AI Composer">
      <div class="ai-header">
        <div class="ai-tabs" role="tablist">
          <button type="button" role="tab" aria-selected="true" class="ai-tab active" data-tab="agent" title="เขียนและแก้โค้ดพร้อม Diff">Agent</button>
          <button type="button" role="tab" aria-selected="false" class="ai-tab" data-tab="ask" title="ถามและรีวิวโค้ดโดยไม่แก้ไฟล์">Ask</button>
          <button type="button" role="tab" aria-selected="false" class="ai-tab" data-tab="team" title="วางแผนและทำครบทีม">Team</button>
          <button type="button" role="tab" aria-selected="false" class="ai-tab" data-tab="history" title="ประวัติงานของโปรเจกต์นี้">History</button>
        </div>
      </div>

      <div class="ai-scroll" id="aiScroll"></div>

      <div class="ai-composer">
        <div id="composerErr" class="composer-err" role="alert"></div>
        <div class="file-chips" id="fileChips"></div>
        <div class="composer-box">
          <div class="mention-menu" id="mentionMenu" role="listbox" aria-label="เลือกไฟล์แนบด้วย @"></div>
          <textarea id="goalInput" aria-label="พิมพ์คำสั่งให้ทีม AI" placeholder="สั่ง Agent เขียน/แก้โค้ด หรือถามเกี่ยวกับไฟล์ที่เปิดอยู่... (Enter เพื่อส่ง)"></textarea>
          <div class="composer-bar">
            <select id="modeSelect" class="ctrl" aria-label="โหมดโมเดล">
              <option value="free">Gemini Free ($0)</option>
              <option value="manual">Manual Relay</option>
            </select>
            <button type="button" class="btn-primary" id="sendBtn">ส่ง &#x21b5;</button>
          </div>
        </div>
      </div>
    </aside>
  </div>

  <footer class="statusbar" id="statusBar" aria-label="IDE Status Bar">
    <div class="sb-left">
      <span class="sb-item sb-branch" id="sbBranch" title="Git Branch">&#x2387; —</span>
      <span class="sb-item sb-file" id="sbFile">พร้อมใช้งาน</span>
    </div>
    <div class="sb-right">
      <span class="sb-item" id="sbCursor">Ln 1, Col 1</span>
      <span class="sb-item" id="sbEncoding">UTF-8</span>
      <span class="sb-item sb-lang" id="sbLang">Plain Text</span>
    </div>
  </footer>

  <div class="modal-backdrop" id="projectModal" role="dialog" aria-modal="true" aria-label="เปิดหรือสลับโปรเจกต์">
    <div class="modal-card">
      <div class="modal-head">
        <span>เปิดโปรเจกต์ (ทำงานทีละ 1 โปรเจกต์)</span>
        <button type="button" class="btn-ghost" id="closeProjectModal">ปิด</button>
      </div>
      <div class="modal-body">
        <div id="projectErr" class="composer-err" role="alert"></div>
        <input class="proj-input" id="projectSearch" aria-label="ค้นหาโปรเจกต์หรือวาง path" placeholder="ค้นหาใน ~/Projects หรือวาง path โฟลเดอร์..." />
        <div class="proj-list" id="projectList"></div>
        <div style="display:flex;justify-content:flex-end;margin-top:10px;">
          <button type="button" class="btn-primary" id="openCustomPathBtn">เปิดตาม Path ที่พิมพ์</button>
        </div>
      </div>
    </div>
  </div>

  <script>${renderStudioClientScript(presetsJson)}</script>
</body>
</html>`;
}
