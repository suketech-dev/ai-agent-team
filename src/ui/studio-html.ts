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
  <style>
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
  </style>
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
      <button type="button" class="icon-btn" id="dockNewChatBtn" title="เริ่มแชท AI ใหม่">+ แชทใหม่</button>
      <button type="button" class="icon-btn" id="dockRefreshBtn" title="รีเฟรชไฟล์และประวัติ">&#x21bb;</button>
      <button type="button" class="icon-btn" id="dockThemeBtn" title="สลับโหมดสว่าง / มืด">&#x25d0;</button>
    </div>
  </header>

  <div class="workspace">
    <aside class="explorer" aria-label="File Explorer">
      <div class="pane-title">
        <span>Explorer</span>
        <span id="fileCountLabel" style="font-weight:500;"></span>
      </div>
      <div class="tree-list" id="treeList"></div>
    </aside>

    <main class="editor-pane" aria-label="Code Editor">
      <div class="tab-bar">
        <div class="tabs" id="editorTabs" role="tablist"></div>
        <div class="editor-actions">
          <span class="save-status" id="saveStatus"></span>
          <button type="button" class="btn-ghost" id="attachActiveBtn" style="display:none;" title="แนบไฟล์นี้ให้ AI">+ @Context</button>
          <button type="button" class="btn-primary" id="saveFileBtn" style="display:none;">บันทึก (&#x2318;S)</button>
        </div>
      </div>
      <div class="breadcrumb" id="editorBreadcrumb" style="display:none;"></div>
      <div class="editor-body" id="editorBody"></div>
    </main>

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

  <script>
    const AVAILABLE_PRESETS = ${presetsJson};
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
    let openTabs = [];
    let activeTabKey = null;
    let activeAiTab = "agent";
    let activeRunId = null;
    let pollTimer = null;
    let projectsCache = [];
    let currentProjectPath = "";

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
      if (!selectedFiles.length) {
        const activeTab = openTabs.find((t) => t.key === activeTabKey && t.kind === "file");
        wrap.innerHTML = activeTab
          ? '<span class="chip" style="background:var(--bg-surface-2);border-color:var(--border);color:var(--muted);" title="ส่งไฟล์ที่เปิดอยู่ตรงกลางให้ AI อัตโนมัติ">อัตโนมัติ: @' + esc(activeTab.path) + '</span>'
          : "";
        return;
      }
      wrap.innerHTML = selectedFiles.map((f) =>
        '<span class="chip"><span>@' + esc(f) + '</span><button type="button" aria-label="ถอดไฟล์" data-rm="' + esc(f) + '">&times;</button></span>'
      ).join("");
      wrap.querySelectorAll("button").forEach((b) => {
        b.onclick = () => {
          const target = b.getAttribute("data-rm");
          if (target) toggleContextFile(target);
        };
      });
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
        body.innerHTML = '<div class="code-wrap"><div class="gutter" id="codeGutter"></div><textarea class="code-editor" id="codeTextarea" aria-label="ตัวแก้ไขโค้ด" spellcheck="false"></textarea></div>';
        const gutter = document.getElementById("codeGutter");
        const ta = document.getElementById("codeTextarea");
        ta.value = tab.content;
        updateLineNumbers(tab.content, gutter);
        ta.addEventListener("input", () => {
          tab.content = ta.value;
          updateLineNumbers(ta.value, gutter);
          renderTabs();
        });
        ta.addEventListener("scroll", () => { gutter.scrollTop = ta.scrollTop; });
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
            renderTabs();
          }
        });
        return;
      }

      saveBtn.style.display = "none";
      attachBtn.style.display = "none";
      crumb.style.display = "none";
      const pd = tab.patchData;
      const itemsHtml = pd.items.map((it) => {
        const inner = it.error
          ? '<div style="color:var(--err);padding:8px 0;">ข้อผิดพลาด: ' + esc(it.error) + '</div>'
          : '<div class="diff-box">' + renderDiffLines(it.diff) + '</div>';
        return '<div style="margin-bottom:18px;"><div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;"><span class="patch-badge">' +
          esc(it.action) + '</span><code>' + esc(it.path) + '</code><span style="color:var(--muted);">— ' + esc(it.reason) + '</span></div>' + inner + '</div>';
      }).join("");
      body.innerHTML =
        '<div class="diff-view-wrap">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">' +
        '<h2 style="margin:0;font-size:17px;">Diff Preview (' + pd.count + ' ไฟล์)</h2>' +
        '<button type="button" class="btn-primary" id="centerApplyBtn"' + (pd.ok ? '' : ' disabled') + '>Apply Patches (' + pd.count + ' ไฟล์)</button></div>' +
        '<div id="centerApplyMsg" style="margin-bottom:10px;font-size:13px;"></div>' +
        itemsHtml + '</div>';
      const applyBtn = document.getElementById("centerApplyBtn");
      if (applyBtn) {
        applyBtn.onclick = () => runApplyPatches(tab.runId, applyBtn, document.getElementById("centerApplyMsg"));
      }
    }

    async function runApplyPatches(runId, btnEl, msgEl) {
      if (btnEl) btnEl.disabled = true;
      if (msgEl) { msgEl.style.color = "var(--muted)"; msgEl.textContent = "กำลังเขียนไฟล์ลงโปรเจกต์..."; }
      try {
        const res = await fetch("/api/runs/" + encodeURIComponent(runId) + "/apply-patches", { method: "POST" });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.ok) {
          if (msgEl) { msgEl.style.color = "var(--ok)"; msgEl.textContent = "เขียนไฟล์ลงโปรเจกต์สำเร็จ " + d.appliedCount + " ไฟล์แล้ว"; }
          await loadProjectFiles();
          for (const f of (d.files || [])) {
            const tab = openTabs.find((t) => t.key === ("file:" + f.path));
            if (tab) {
              const fr = await fetch("/api/file?path=" + encodeURIComponent(f.path));
              if (fr.ok) {
                const fd = await fr.json();
                tab.content = fd.content;
                tab.savedContent = fd.content;
              }
            }
          }
          renderTabs();
        } else {
          if (msgEl) { msgEl.style.color = "var(--err)"; msgEl.textContent = "ไม่สำเร็จ: " + (d.error || res.status); }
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
      if (!res.ok) return;
      const d = await res.json();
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
          if (!pr.ok) return;
          const pd = await pr.json();
          if (!pd.count) return;
          const rows = pd.items.map((it) =>
            '<div class="patch-row"><span><span class="patch-badge">' + esc(it.action) + '</span> <code>' + esc(it.path) + '</code></span>' +
            '<button type="button" class="btn-ghost" data-viewdiff="1" style="min-height:26px;padding:0 8px;">ดู Diff</button></div>'
          ).join("");
          slot.innerHTML =
            '<div class="patch-card">' +
            '<div class="patch-card-head"><span>Code Changes (' + pd.count + ' ไฟล์)</span><span>' + (pd.ok ? 'พร้อม Apply' : 'มี Error') + '</span></div>' +
            rows +
            '<div class="patch-actions"><span id="aiApplyMsg" style="font-size:12px;color:var(--muted);">ตรวจ Diff ตรงกลางก่อนกด</span>' +
            '<button type="button" class="btn-primary" id="aiApplyBtn"' + (pd.ok ? '' : ' disabled') + '>Apply (' + pd.count + ')</button></div></div>';
          slot.querySelectorAll("[data-viewdiff]").forEach((b) => {
            b.onclick = () => openDiffTab(runId, pd);
          });
          const applyBtn = document.getElementById("aiApplyBtn");
          if (applyBtn) {
            applyBtn.onclick = () => runApplyPatches(runId, applyBtn, document.getElementById("aiApplyMsg"));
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
      const goal = input.value.trim();
      if (!goal) return;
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
        openTabs = [];
        activeTabKey = null;
        activeRunId = null;
        if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; }
        document.getElementById("projectModal").classList.remove("open");
        renderFileChips();
        renderEditor();
        renderAiEmpty();
        await loadProjectFiles();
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
        const modal = document.getElementById("projectModal");
        if (modal && modal.classList.contains("open")) modal.classList.remove("open");
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        const search = document.getElementById("treeSearch");
        if (search) { search.focus(); search.select(); }
      }
    });

    renderFileChips();
    renderEditor();
    renderAiEmpty();
    loadProjectFiles();
  </script>
</body>
</html>`;
}
