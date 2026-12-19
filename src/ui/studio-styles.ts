export const STUDIO_STYLES = `
    :root {
      --bg-canvas: #09090b;
      --bg-header: #0d0e12;
      --bg-pane: #111217;
      --bg-surface: #181920;
      --bg-surface-2: #20222c;
      --border: rgba(255, 255, 255, 0.08);
      --border-strong: rgba(255, 255, 255, 0.15);
      --text: #f4f4f6;
      --muted: #a1a1b0;
      --subtle: #787a8d;
      --accent: #6366f1;
      --accent-hover: #818cf8;
      --accent-soft: rgba(99, 102, 241, 0.16);
      --accent-border: rgba(99, 102, 241, 0.45);
      --ok: #34d399;
      --ok-soft: rgba(52, 211, 153, 0.14);
      --warn: #fbbf24;
      --warn-soft: rgba(251, 191, 36, 0.14);
      --err: #fb7185;
      --err-soft: rgba(251, 113, 133, 0.14);
      --shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
      --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    body.light {
      --bg-canvas: #ffffff;
      --bg-header: #f6f7fa;
      --bg-pane: #f9fafc;
      --bg-surface: #ffffff;
      --bg-surface-2: #eef1f6;
      --border: rgba(15, 23, 42, 0.09);
      --border-strong: rgba(15, 23, 42, 0.16);
      --text: #0f172a;
      --muted: #475569;
      --subtle: #64748b;
      --accent: #4f46e5;
      --accent-hover: #4338ca;
      --accent-soft: rgba(79, 70, 229, 0.10);
      --accent-border: rgba(79, 70, 229, 0.35);
      --ok: #059669;
      --ok-soft: rgba(5, 150, 105, 0.12);
      --warn: #d97706;
      --warn-soft: rgba(217, 119, 6, 0.12);
      --err: #e11d48;
      --err-soft: rgba(225, 29, 72, 0.12);
      --shadow: 0 18px 40px rgba(15, 23, 42, 0.14);
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; margin: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Sukhumvit Set", "Noto Sans Thai", "Segoe UI", sans-serif;
      background: var(--bg-canvas);
      color: var(--text);
      font-size: 13.5px;
      line-height: 1.6;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      -webkit-font-smoothing: antialiased;
    }
    button:focus-visible, select:focus-visible, input:focus-visible, textarea:focus-visible, summary:focus-visible, [tabindex="0"]:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .topbar {
      height: 46px;
      background: var(--bg-header);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      gap: 12px;
      flex-shrink: 0;
    }
    .top-left, .top-right { display: flex; align-items: center; gap: 8px; }
    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: linear-gradient(135deg, #6366f1 0%, #38bdf8 100%);
      color: #fff;
      font-weight: 800;
      font-size: 12px;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 10px rgba(99, 102, 241, 0.35);
    }
    .brand-name { font-weight: 700; font-size: 13.5px; letter-spacing: -0.01em; }
    .divider-v { width: 1px; height: 18px; background: var(--border-strong); margin: 0 2px; }
    .project-pill {
      min-height: 30px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-surface);
      color: var(--text);
      font-size: 12.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .project-pill:hover { border-color: var(--accent-border); background: var(--bg-surface-2); }
    .status-dot { width: 7px; height: 7px; border-radius: 999px; background: var(--ok); box-shadow: 0 0 8px var(--ok); }
    .cmd-search {
      flex: 1;
      max-width: 360px;
      min-height: 30px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-surface);
      color: var(--text);
      padding: 0 12px;
      font-size: 12.5px;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .cmd-search:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); outline: none; }
    .cmd-search::placeholder { color: var(--subtle); }
    .icon-btn {
      min-width: 32px;
      height: 32px;
      padding: 0 9px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-surface);
      color: var(--muted);
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      transition: all 0.15s;
    }
    .icon-btn:hover { color: var(--text); border-color: var(--border-strong); background: var(--bg-surface-2); }

    .workspace {
      flex: 1;
      display: flex;
      min-height: 0;
      overflow: hidden;
    }

    .explorer {
      width: 248px;
      background: var(--bg-pane);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .pane-title {
      padding: 10px 14px 8px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--subtle);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .tree-list {
      flex: 1;
      overflow-y: auto;
      padding: 2px 8px 12px;
      font-family: var(--mono);
      font-size: 12px;
    }
    .tree-dir { margin-bottom: 1px; }
    .tree-dir > summary {
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
      color: var(--muted);
      font-weight: 600;
      user-select: none;
      list-style: none;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tree-dir > summary::-webkit-details-marker { display: none; }
    .tree-dir > summary::before { content: "\\25b8"; font-size: 10px; color: var(--subtle); transition: transform 0.12s; }
    .tree-dir[open] > summary::before { transform: rotate(90deg); }
    .tree-dir > summary:hover { background: var(--bg-surface-2); color: var(--text); }
    .tree-children {
      padding-left: 11px;
      margin-left: 9px;
      border-left: 1px solid var(--border);
    }
    .tree-file-row {
      display: flex;
      align-items: center;
      gap: 4px;
      border-radius: 6px;
      padding: 1px 4px 1px 2px;
    }
    .tree-file-row:hover { background: var(--bg-surface-2); }
    .tree-file-row.active { background: var(--accent-soft); }
    .tree-file-btn {
      flex: 1;
      text-align: left;
      border: none;
      background: none;
      color: var(--text);
      padding: 4px 4px;
      font-family: var(--mono);
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      overflow: hidden;
    }
    .tree-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ext-tag {
      font-size: 9px;
      font-weight: 800;
      padding: 1px 4px;
      border-radius: 4px;
      min-width: 24px;
      text-align: center;
      flex-shrink: 0;
    }
    .ext-ts { background: rgba(56, 189, 248, 0.16); color: #38bdf8; }
    .ext-js { background: rgba(251, 191, 36, 0.16); color: #fbbf24; }
    .ext-json { background: rgba(52, 211, 153, 0.16); color: #34d399; }
    .ext-md { background: rgba(167, 139, 250, 0.16); color: #a78bfa; }
    .ext-yaml { background: rgba(251, 113, 133, 0.16); color: #fb7185; }
    .ext-other { background: var(--bg-surface-2); color: var(--muted); }
    .tree-add-btn {
      border: none;
      background: transparent;
      color: var(--subtle);
      font-size: 13px;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 5px;
      opacity: 0.7;
    }
    .tree-add-btn:hover, .tree-add-btn.in-ctx { opacity: 1; color: var(--accent-hover); background: var(--accent-soft); }

    .editor-pane {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      background: var(--bg-canvas);
    }
    .tab-bar {
      min-height: 38px;
      background: var(--bg-pane);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 10px;
      gap: 8px;
    }
    .tabs { display: flex; align-items: center; gap: 2px; overflow-x: auto; flex: 1; }
    .tab {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 11px;
      border-bottom: 2px solid transparent;
      color: var(--muted);
      font-family: var(--mono);
      font-size: 12px;
      cursor: pointer;
      white-space: nowrap;
      transition: color 0.12s, background 0.12s;
    }
    .tab:hover { color: var(--text); background: var(--bg-surface-2); }
    .tab.active { color: var(--text); font-weight: 600; border-bottom-color: var(--accent); background: var(--bg-canvas); }
    .tab-close { border: none; background: none; color: var(--subtle); cursor: pointer; font-size: 14px; padding: 0 2px; line-height: 1; }
    .tab-close:hover { color: var(--text); }
    .dirty-dot { color: var(--accent-hover); font-size: 10px; }
    .editor-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .save-status { font-size: 12px; color: var(--muted); }
    .breadcrumb {
      padding: 5px 16px;
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--subtle);
      border-bottom: 1px solid var(--border);
      background: var(--bg-canvas);
    }

    .editor-body { flex: 1; display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
    .code-wrap { flex: 1; display: flex; min-height: 0; overflow: hidden; }
    .gutter {
      width: 50px;
      padding: 14px 10px 14px 4px;
      text-align: right;
      background: var(--bg-canvas);
      border-right: 1px solid var(--border);
      color: var(--subtle);
      font-family: var(--mono);
      font-size: 12.5px;
      line-height: 1.6;
      overflow: hidden;
      user-select: none;
      white-space: pre;
      flex-shrink: 0;
    }
    textarea.code-editor {
      flex: 1;
      border: none;
      outline: none;
      resize: none;
      background: var(--bg-canvas);
      color: var(--text);
      padding: 14px 18px;
      font-family: var(--mono);
      font-size: 12.5px;
      line-height: 1.6;
      tab-size: 2;
      white-space: pre;
      overflow: auto;
    }

    .center-empty {
      flex: 1;
      overflow-y: auto;
      padding: 48px 32px;
      max-width: 680px;
      width: 100%;
      margin: 0 auto;
      position: relative;
    }
    .hero-glow {
      position: absolute;
      top: 16px;
      left: 50%;
      transform: translateX(-50%);
      width: 320px;
      height: 120px;
      background: radial-gradient(circle, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
      pointer-events: none;
    }
    .center-empty h1 { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 8px; position: relative; }
    .center-empty p { color: var(--muted); margin: 0 0 24px; font-size: 14px; position: relative; }
    .quick-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; position: relative; }
    .quick-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 16px;
      text-align: left;
      cursor: pointer;
      color: var(--text);
      transition: border-color 0.15s, transform 0.12s, background 0.15s;
    }
    .quick-card:hover { border-color: var(--accent-border); background: var(--bg-surface-2); transform: translateY(-1px); }
    .quick-badge {
      display: inline-block;
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 6px;
      background: var(--accent-soft);
      color: var(--accent-hover);
      margin-bottom: 8px;
    }
    .quick-title { font-weight: 600; font-size: 13.5px; margin-bottom: 4px; }
    .quick-desc { font-size: 12px; color: var(--muted); line-height: 1.5; }

    .diff-view-wrap { flex: 1; overflow-y: auto; padding: 20px 24px; }

    .ai-pane {
      width: 400px;
      background: var(--bg-pane);
      border-left: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .ai-header {
      padding: 8px 12px;
      border-bottom: 1px solid var(--border);
    }
    .ai-tabs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 3px;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 9px;
      padding: 3px;
    }
    .ai-tab {
      min-height: 28px;
      border-radius: 6px;
      border: none;
      background: transparent;
      color: var(--muted);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s;
    }
    .ai-tab:hover { color: var(--text); }
    .ai-tab.active { background: var(--accent); color: #fff; box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35); }

    .ai-scroll {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .run-item {
      width: 100%;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--bg-surface);
      cursor: pointer;
      text-align: left;
      color: var(--text);
      transition: border-color 0.15s;
    }
    .run-item:hover, .run-item.active { border-color: var(--accent-border); }
    .run-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 11.5px; color: var(--muted); margin-bottom: 4px; }
    .run-goal { font-size: 13px; font-weight: 500; line-height: 1.45; }

    .badge { font-size: 10.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
    .b-ok { background: var(--ok-soft); color: var(--ok); }
    .b-warn { background: var(--warn-soft); color: var(--warn); }
    .b-run { background: var(--accent-soft); color: var(--accent-hover); }
    .b-err { background: var(--err-soft); color: var(--err); }

    .user-bubble {
      background: var(--bg-surface-2);
      border: 1px solid var(--border);
      border-radius: 11px;
      padding: 10px 13px;
      font-size: 13.5px;
      font-weight: 600;
    }
    .hero-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-left: 3px solid var(--accent);
      border-radius: 11px;
      padding: 13px 14px;
    }
    .hero-head { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 6px; font-size: 11.5px; }
    .hero-role { color: var(--accent-hover); font-weight: 700; }
    .hero-stats { color: var(--subtle); }
    .hero-summary { font-size: 13.5px; line-height: 1.65; }
    .process-box {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      font-size: 12px;
      overflow: hidden;
    }
    .process-box summary { padding: 8px 11px; cursor: pointer; color: var(--muted); }
    .process-inner { padding: 8px 10px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 8px; }

    .patch-card {
      border: 1px solid var(--accent-border);
      border-radius: 11px;
      background: var(--bg-surface);
      overflow: hidden;
    }
    .patch-card-head {
      display: flex;
      justify-content: space-between;
      padding: 9px 12px;
      background: var(--accent-soft);
      font-size: 12.5px;
      font-weight: 700;
    }
    .patch-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      border-top: 1px solid var(--border);
      font-size: 12px;
    }
    .patch-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 2px 6px; border-radius: 5px; background: var(--accent-soft); color: var(--accent-hover); }
    .diff-box {
      margin: 6px 0 0;
      padding: 12px 14px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: #0b0c10;
      font-family: var(--mono);
      font-size: 12px;
      line-height: 1.55;
      overflow-x: auto;
      white-space: pre;
    }
    body.light .diff-box { background: #0f172a; color: #f8fafc; }
    .diff-add { color: #34d399; display: block; }
    .diff-del { color: #fb7185; display: block; }
    .diff-ctx { color: #94a3b8; display: block; }
    .patch-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 10px 12px;
      border-top: 1px solid var(--border);
      background: var(--bg-surface-2);
    }

    .ai-composer {
      border-top: 1px solid var(--border);
      padding: 10px 12px 12px;
      background: var(--bg-pane);
    }
    .composer-err {
      display: none;
      margin-bottom: 8px;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--err-soft);
      color: var(--err);
      font-size: 12px;
    }
    .composer-err.show { display: block; }
    .file-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: var(--accent-soft);
      border: 1px solid var(--accent-border);
      color: var(--text);
      border-radius: 7px;
      padding: 2px 8px;
      font-size: 11.5px;
      font-family: var(--mono);
    }
    .chip button { border: none; background: none; color: var(--text); cursor: pointer; font-size: 13px; padding: 0; }
    .composer-box {
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      border-radius: 12px;
      padding: 9px 11px;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .composer-box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    textarea#goalInput {
      width: 100%;
      min-height: 54px;
      max-height: 140px;
      resize: vertical;
      border: none;
      outline: none;
      background: transparent;
      color: var(--text);
      font-family: inherit;
      font-size: 13.5px;
      line-height: 1.55;
    }
    textarea#goalInput::placeholder { color: var(--subtle); }
    .composer-bar { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 8px; }

    .btn-primary {
      min-height: 32px;
      background: var(--accent);
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 0 13px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-primary:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-ghost {
      min-height: 32px;
      background: var(--bg-surface);
      color: var(--text);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      padding: 0 10px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-ghost:hover { border-color: var(--accent-border); background: var(--bg-surface-2); }
    select.ctrl {
      min-height: 32px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg-surface-2);
      color: var(--text);
      padding: 0 8px;
      font-size: 12px;
    }

    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(4px);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 16px;
    }
    .modal-backdrop.open { display: flex; }
    .modal-card {
      width: 100%;
      max-width: 460px;
      background: var(--bg-surface);
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      overflow: hidden;
      box-shadow: var(--shadow);
    }
    .modal-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--border); font-weight: 700; }
    .modal-body { padding: 14px 16px 16px; }
    .proj-input { width: 100%; min-height: 36px; border-radius: 8px; border: 1px solid var(--border-strong); background: var(--bg-surface-2); color: var(--text); padding: 0 12px; font-size: 13px; margin-bottom: 10px; }
    .proj-list { max-height: 240px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
    .proj-item { width: 100%; text-align: left; padding: 8px 10px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--text); cursor: pointer; display: flex; justify-content: space-between; font-size: 13px; }
    .proj-item:hover { background: var(--bg-surface-2); }
    .proj-item.active { background: var(--accent-soft); border-color: var(--accent-border); font-weight: 600; }

    @media (max-width: 1024px) {
      .explorer { width: 200px; }
      .ai-pane { width: 325px; }
      .quick-grid { grid-template-columns: 1fr; }
    }

    .verify-drawer {
      border-top: 1px solid var(--border-strong);
      background: var(--bg-pane);
      display: flex;
      flex-direction: column;
      height: 210px;
      flex-shrink: 0;
    }
    .verify-drawer.collapsed { height: 38px; }
    .term-head {
      height: 38px;
      padding: 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .verify-drawer.collapsed .term-head { border-bottom: none; }
    .term-left, .term-right { display: flex; align-items: center; gap: 6px; }
    .term-title { font-size: 11.5px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
    .term-btn {
      min-height: 26px;
      padding: 0 9px;
      border-radius: 6px;
      border: 1px solid var(--border-strong);
      background: var(--bg-surface);
      color: var(--text);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .term-btn:hover:not(:disabled) { border-color: var(--accent-border); background: var(--bg-surface-2); }
    .term-btn:disabled { opacity: 0.38; cursor: not-allowed; }
    .term-fix-btn {
      min-height: 26px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid rgba(251, 113, 133, 0.45);
      background: var(--err-soft);
      color: var(--err);
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .term-fix-btn:hover:not(:disabled) { filter: brightness(1.1); }
    .term-fix-btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .term-output {
      flex: 1;
      margin: 0;
      padding: 10px 14px;
      overflow: auto;
      background: #0b0c10;
      color: #d4d4d8;
      font-family: var(--mono);
      font-size: 11.5px;
      line-height: 1.55;
      white-space: pre-wrap;
      word-break: break-word;
    }
    body.light .term-output { background: #0f172a; color: #e2e8f0; }
    .verify-drawer.collapsed .term-output { display: none; }


    .chip-sel {
      background: rgba(56, 189, 248, 0.14);
      border-color: rgba(56, 189, 248, 0.45);
      color: var(--text);
    }


    .code-stage {
      position: relative;
      flex: 1;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
      background: var(--bg-canvas);
    }
    .code-highlight {
      position: absolute;
      inset: 0;
      margin: 0;
      padding: 14px 18px;
      font-family: var(--mono);
      font-size: 12.5px;
      line-height: 1.6;
      tab-size: 2;
      white-space: pre;
      overflow: hidden;
      pointer-events: none;
      color: var(--text);
      z-index: 1;
    }
    .code-stage textarea.code-editor {
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      background: transparent;
      color: transparent;
      caret-color: var(--text);
    }
    .code-stage textarea.code-editor::selection {
      background: rgba(99, 102, 241, 0.34);
    }
    .tok-kw { color: #c084fc; font-weight: 600; }
    .tok-str { color: #34d399; }
    .tok-num { color: #fbbf24; }
    .tok-com { color: #6b7280; font-style: italic; }
    .tok-fn { color: #38bdf8; }
    .tok-type { color: #fb7185; }
    body.light .tok-kw { color: #7c3aed; }
    body.light .tok-str { color: #059669; }
    body.light .tok-num { color: #d97706; }
    body.light .tok-com { color: #64748b; }
    body.light .tok-fn { color: #0284c7; }
    body.light .tok-type { color: #e11d48; }

    .editor-body { position: relative; }
    .inline-edit-bar {
      position: absolute;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      width: min(620px, calc(100% - 32px));
      background: var(--bg-surface);
      border: 1px solid var(--accent-border);
      border-radius: 12px;
      box-shadow: var(--shadow);
      z-index: 30;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .inline-edit-bar.open { display: flex; }
    .ie-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      background: var(--accent-soft);
      font-size: 12px;
      font-weight: 700;
    }
    .ie-scope { font-family: var(--mono); font-weight: 500; color: var(--muted); font-size: 11.5px; }
    .ie-row { display: flex; align-items: center; gap: 8px; padding: 10px 12px; }
    .ie-input {
      flex: 1;
      min-height: 34px;
      border-radius: 8px;
      border: 1px solid var(--border-strong);
      background: var(--bg-surface-2);
      color: var(--text);
      padding: 0 10px;
      font-family: inherit;
      font-size: 13px;
    }
    .ie-input:focus { border-color: var(--accent); outline: none; }
    .ie-diff-wrap {
      max-height: 220px;
      overflow: auto;
      padding: 0 12px 10px;
      display: none;
    }
    .ie-diff-wrap.show { display: block; }
    .ie-footer {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 12px;
      border-top: 1px solid var(--border);
      background: var(--bg-surface-2);
      font-size: 12px;
    }
    .ie-footer.show { display: flex; }

    .pane-resizer {
      width: 4px;
      cursor: col-resize;
      background: transparent;
      flex-shrink: 0;
      position: relative;
      z-index: 6;
      transition: background 120ms ease;
    }
    .pane-resizer:hover, .pane-resizer.dragging, .pane-resizer:focus-visible {
      background: var(--accent);
      outline: none;
    }
    body.is-resizing {
      cursor: col-resize !important;
      user-select: none !important;
    }

    .pane-title-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .pane-icon-btn {
      width: 22px;
      height: 22px;
      border-radius: 5px;
      border: 1px solid var(--border);
      background: var(--bg-surface-2);
      color: var(--text);
      font-size: 14px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .pane-icon-btn:hover {
      border-color: var(--accent);
      color: var(--accent);
    }

    .tree-row-actions {
      margin-left: auto;
      display: none;
      align-items: center;
      gap: 2px;
      flex-shrink: 0;
    }
    .tree-list [data-path]:hover .tree-row-actions,
    .tree-list [data-file]:hover .tree-row-actions,
    .tree-list [data-path]:focus-within .tree-row-actions,
    .tree-list [data-file]:focus-within .tree-row-actions {
      display: inline-flex;
    }
    .tree-act-btn {
      width: 18px;
      height: 18px;
      border-radius: 4px;
      font-size: 11px;
      line-height: 18px;
      text-align: center;
      color: var(--muted);
      cursor: pointer;
    }
    .tree-act-btn:hover {
      background: var(--bg-surface-2);
      color: var(--text);
    }
    .tree-act-btn.del:hover {
      color: #f87171;
    }

    .statusbar {
      height: 24px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 12px;
      background: var(--bg-surface);
      border-top: 1px solid var(--border);
      font-size: 11.5px;
      color: var(--muted);
      gap: 12px;
      user-select: none;
    }
    .sb-left, .sb-right {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .sb-item {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .sb-branch {
      color: var(--accent);
      font-weight: 600;
    }
    .sb-lang {
      font-weight: 600;
      color: var(--text);
    }

    .exp-tabs {
      display: flex;
      gap: 4px;
      padding: 6px 8px;
      border-bottom: 1px solid var(--border);
      background: var(--bg-surface);
      flex-shrink: 0;
    }
    .exp-tab {
      flex: 1;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--muted);
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .exp-tab.active {
      background: var(--bg-surface-2);
      color: var(--text);
      border-color: var(--border);
    }

    .gsearch-pane {
      display: none;
      flex: 1;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    .gsearch-pane.active { display: flex; }
    .gsearch-bar {
      display: flex;
      gap: 4px;
      padding: 8px;
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .gsearch-input {
      flex: 1;
      min-width: 0;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg-canvas);
      color: var(--text);
      font-size: 12px;
      outline: none;
    }
    .gsearch-input:focus { border-color: var(--accent); }
    .gsearch-case {
      padding: 0 7px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg-surface-2);
      color: var(--muted);
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .gsearch-case.active {
      border-color: var(--accent);
      color: var(--accent);
      background: rgba(99, 102, 241, 0.14);
    }
    .gsearch-meta {
      padding: 5px 10px;
      font-size: 11px;
      color: var(--muted);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .gsearch-results {
      flex: 1;
      overflow-y: auto;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .gsearch-item {
      width: 100%;
      text-align: left;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .gsearch-item:hover {
      background: var(--bg-surface-2);
      border-color: var(--border);
    }
    .gsearch-path {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--accent);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gsearch-preview {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .composer-box { position: relative; }
    .mention-menu {
      display: none;
      position: absolute;
      left: 0;
      right: 0;
      bottom: calc(100% + 6px);
      max-height: 220px;
      overflow-y: auto;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
      padding: 4px;
      z-index: 30;
    }
    .mention-menu.open { display: block; }
    .mention-item {
      width: 100%;
      text-align: left;
      padding: 6px 9px;
      border-radius: 6px;
      border: 0;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .mention-item.active, .mention-item:hover {
      background: rgba(99, 102, 241, 0.18);
      color: var(--text);
    }
    .mention-sub {
      font-size: 10.5px;
      color: var(--muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .git-badge {
      display: inline-block;
      margin-left: 4px;
      padding: 0 5px;
      border-radius: 999px;
      background: var(--accent);
      color: #fff;
      font-size: 10px;
      line-height: 15px;
      vertical-align: middle;
    }
    .git-pane {
      display: none;
      flex: 1;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    .git-pane.active { display: flex; }
    .git-commit-box {
      padding: 8px;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-shrink: 0;
    }
    .git-commit-input {
      width: 100%;
      min-height: 54px;
      resize: vertical;
      padding: 6px 8px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--bg-canvas);
      color: var(--text);
      font-family: inherit;
      font-size: 12px;
      outline: none;
    }
    .git-commit-input:focus { border-color: var(--accent); }
    .git-commit-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .git-commit-actions .btn-primary { flex: 1; }
    .git-msg {
      font-size: 11px;
      color: var(--muted);
      min-height: 15px;
    }
    .git-list {
      flex: 1;
      overflow-y: auto;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .git-item {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 7px;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--text);
      font-size: 12px;
      cursor: pointer;
      text-align: left;
      width: 100%;
    }
    .git-item:hover {
      background: var(--bg-surface-2);
      border-color: var(--border);
    }
    .git-st {
      width: 16px;
      height: 16px;
      border-radius: 4px;
      font-size: 10.5px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      background: var(--bg-surface-2);
      color: var(--accent);
    }
    .git-st.st-M { color: #f59e0b; }
    .git-st.st-A, .git-st.st-U { color: #10b981; }
    .git-st.st-D { color: #ef4444; }
    .git-path {
      flex: 1;
      min-width: 0;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

`;
