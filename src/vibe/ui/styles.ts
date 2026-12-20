export const VIBE_STYLES = `
  :root, [data-theme="dark"] {
    --bg: #171717;
    --surface: #1c1c1c;
    --surface-2: #1f1f1f;
    --surface-3: #262626;
    --hover: #2e2e2e;
    --border: #2e2e2e;
    --border-subtle: #262626;
    --border-strong: #363636;
    --text: #ededed;
    --text-2: #a0a0a0;
    --muted: #838383;
    --brand: #3ecf8e;
    --brand-soft: rgba(62, 207, 142, .10);
    --brand-line: rgba(62, 207, 142, .40);
    --cta-bg: #006239;
    --cta-text: #ffffff;
    --cta-hover: #0a7a4a;
    --ok: #3ecf8e;
    --ok-soft: rgba(62, 207, 142, .10);
    --ok-line: rgba(62, 207, 142, .28);
    --ok-text: #6ee7b7;
    --err: #e5484d;
    --err-soft: rgba(229, 72, 77, .12);
    --err-line: rgba(229, 72, 77, .28);
    --err-text: #ff9592;
    --warn: #f5a623;
    --warn-soft: rgba(245, 166, 35, .12);
    --warn-text: #fcd34d;
    --blue: #3291ff;
    --blue-soft: rgba(50, 145, 255, .14);
    --blue-line: rgba(50, 145, 255, .32);
    --code-bg: #131313;
    --grid-dot: rgba(255, 255, 255, .04);
    --shadow: 0 12px 32px rgba(0, 0, 0, .5);
  }
  [data-theme="light"] {
    --bg: #fcfcfc;
    --surface: #f8f9fa;
    --surface-2: #f1f3f5;
    --surface-3: #e9ecef;
    --hover: #e6e8eb;
    --border: #e6e8eb;
    --border-subtle: #eceef0;
    --border-strong: #c1c8cd;
    --text: #11181c;
    --text-2: #5b6369;
    --muted: #6f777d;
    --brand: #0f8f5a;
    --brand-soft: rgba(15, 143, 90, .08);
    --brand-line: rgba(15, 143, 90, .32);
    --cta-bg: #3ecf8e;
    --cta-text: #0b1f15;
    --cta-hover: #34b97d;
    --ok: #047857;
    --ok-soft: rgba(16, 185, 129, .10);
    --ok-line: rgba(16, 185, 129, .26);
    --ok-text: #065f46;
    --err: #dc2626;
    --err-soft: rgba(220, 38, 38, .08);
    --err-line: rgba(220, 38, 38, .22);
    --err-text: #991b1b;
    --warn: #b45309;
    --warn-soft: rgba(245, 158, 11, .12);
    --warn-text: #92400e;
    --blue: #0070f3;
    --blue-soft: rgba(0, 112, 243, .08);
    --blue-line: rgba(0, 112, 243, .24);
    --code-bg: #fafafa;
    --grid-dot: rgba(0, 0, 0, .06);
    --shadow: 0 12px 32px rgba(0, 0, 0, .10);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans Thai", "Segoe UI", system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.55;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }
  :focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  ::-webkit-scrollbar { width: 7px; height: 7px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--border-strong); }

  header {
    height: 44px;
    padding: 0 14px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }
  .crumb { display: flex; align-items: center; gap: 8px; font-size: 12.5px; min-width: 0; }
  .mark {
    width: 20px; height: 20px; border-radius: 5px;
    background: var(--cta-bg); color: var(--cta-text);
    display: grid; place-items: center; font-size: 9px; font-weight: 800;
    flex-shrink: 0;
  }
  .slash { color: var(--border-strong); font-weight: 300; }
  .repo-name { color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .crumb strong { font-weight: 600; letter-spacing: -.015em; white-space: nowrap; }
  .meta { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }

  .badge {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 2px 8px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--surface-2);
    font-size: 11px; font-weight: 500; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    white-space: nowrap;
  }
  .badge.ok { border-color: var(--ok-line); background: var(--ok-soft); color: var(--ok-text); }
  .badge.err { border-color: var(--err-line); background: var(--err-soft); color: var(--err-text); }
  .badge.warn { border-color: transparent; background: var(--warn-soft); color: var(--warn-text); }
  .badge.blue { border-color: var(--blue-line); background: var(--blue-soft); color: var(--blue); }

  .state-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--muted); flex-shrink: 0; }
  .state-dot.ready { background: var(--ok); }
  .state-dot.running { background: var(--blue); animation: pulse 1.2s ease-in-out infinite; }
  .state-dot.staged { background: var(--warn); }
  .state-dot.error { background: var(--err); }
  @keyframes pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: .45; transform: scale(.82); }
  }

  main {
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    min-height: 0;
  }

  .left {
    background: var(--surface);
    border-left: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  main.sidebar-collapsed { grid-template-columns: minmax(0, 1fr); }
  main.sidebar-collapsed .left { display: none; }
  .composer-sec {
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    border-top: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .field-label {
    display: flex; justify-content: space-between; align-items: center;
    font-size: 11.5px; font-weight: 500; color: var(--text-2);
  }
  .kbd {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px; color: var(--muted);
    background: var(--surface-2); border: 1px solid var(--border);
    border-radius: 4px; padding: 1px 4px;
  }
  textarea {
    width: 100%; min-height: 92px; max-height: 200px;
    padding: 9px 10px; border-radius: 7px;
    background: var(--code-bg); color: var(--text);
    border: 1px solid var(--border);
    font: inherit; font-size: 12.5px; line-height: 1.55;
    resize: vertical;
    transition: border-color .15s, box-shadow .15s;
  }
  textarea:hover { border-color: var(--border-strong); }
  textarea:focus { outline: none; border-color: var(--blue); box-shadow: 0 0 0 2px var(--blue-soft); }

  .presets { display: flex; gap: 5px; flex-wrap: wrap; }
  .chip {
    height: 22px; padding: 0 8px; border-radius: 999px;
    border: 1px solid var(--border); background: transparent;
    color: var(--text-2); font-size: 11px; font-weight: 500;
    cursor: pointer; display: inline-flex; align-items: center; gap: 4px;
    transition: background .12s, color .12s, border-color .12s;
  }
  .chip:hover:not(:disabled) { background: var(--surface-2); color: var(--text); border-color: var(--border-strong); }
  .chip.active { background: var(--cta-bg); color: var(--cta-text); border-color: transparent; }

  .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  select, .input {
    height: 30px; padding: 0 9px; border-radius: 6px;
    background: var(--bg); color: var(--text);
    border: 1px solid var(--border); font: inherit; font-size: 12px;
  }
  select:hover, .input:hover { border-color: var(--border-strong); }
  .input:focus { outline: none; border-color: var(--blue); box-shadow: 0 0 0 2px var(--blue-soft); }

  button {
    height: 30px; padding: 0 11px; border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-2); color: var(--text);
    font: inherit; font-size: 12px; font-weight: 500;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 5px;
    transition: background .12s, border-color .12s, color .12s, opacity .12s;
    white-space: nowrap;
  }
  button:hover:not(:disabled) { background: var(--hover); border-color: var(--border-strong); }
  button:disabled { opacity: .38; cursor: not-allowed; }
  button.primary { background: var(--cta-bg); color: var(--cta-text); border-color: transparent; font-weight: 600; }
  button.primary:hover:not(:disabled) { background: var(--cta-hover); }
  button.ghost { background: transparent; border-color: var(--border); }
  button.danger { color: var(--err-text); border-color: var(--border); background: transparent; }
  button.danger:hover:not(:disabled) { background: var(--err-soft); border-color: var(--err); }
  button.success { background: var(--ok-soft); color: var(--ok-text); border-color: var(--ok-line); font-weight: 600; }
  button.success:hover:not(:disabled) { background: rgba(48, 164, 108, .20); border-color: var(--ok); }
  button.sm { height: 26px; padding: 0 9px; font-size: 11.5px; border-radius: 6px; }

  .timer {
    margin-left: auto; font-size: 11.5px; color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  .pipeline {
    display: grid; grid-template-columns: repeat(4, 1fr);
    border-bottom: 1px solid var(--border);
    background: var(--code-bg);
    flex-shrink: 0;
  }
  .node {
    padding: 7px 4px; text-align: center; font-size: 11px; color: var(--muted);
    border-right: 1px solid var(--border-subtle); font-weight: 500;
  }
  .node:last-child { border-right: none; }
  .node-title { display: inline-flex; align-items: center; gap: 4px; }
  .node-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--border-strong); }
  .node.active { background: var(--blue-soft); color: var(--blue); }
  .node.active .node-dot { background: var(--blue); animation: pulse 1.1s ease-in-out infinite; }
  .node.done { background: var(--ok-soft); color: var(--ok-text); }
  .node.done .node-dot { background: var(--ok); }
  .node small {
    display: block; font-size: 10px; opacity: .82; margin-top: 1px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  .feed-wrap {
    flex: 1; min-height: 0; display: flex; flex-direction: column;
    background: var(--code-bg);
  }
  .feed-head {
    display: flex; align-items: center; justify-content: space-between;
    height: 32px; padding: 0 12px;
    border-bottom: 1px solid var(--border-subtle);
    font-size: 11px; font-weight: 500; color: var(--muted);
    background: var(--surface); flex-shrink: 0;
  }
  .feed {
    flex: 1; min-height: 0; overflow: auto;
    padding: 8px 12px; font-size: 11.5px; line-height: 1.55;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    display: flex; flex-direction: column; gap: 4px;
  }
  .log-line { display: flex; gap: 7px; align-items: flex-start; color: var(--text-2); word-break: break-word; }
  .log-line.tool { color: var(--blue); }
  .log-line.ok { color: var(--ok-text); }
  .log-line.err { color: var(--err-text); }
  .log-line.muted { color: var(--muted); }
  .log-tag { flex-shrink: 0; opacity: .75; }

  .right { display: flex; flex-direction: column; min-height: 0; background: var(--bg); }
  .topbar {
    height: 40px; padding: 0 16px;
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    border-bottom: 1px solid var(--border); background: var(--bg);
    flex-shrink: 0;
  }
  .tabs { display: flex; align-items: center; gap: 16px; height: 100%; }
  .tab {
    height: 40px; padding: 0 2px; border: none; border-radius: 0;
    border-bottom: 2px solid transparent; background: transparent;
    color: var(--muted); font-size: 12.5px; font-weight: 500;
  }
  .tab:hover:not(:disabled) { background: transparent; color: var(--text); }
  .tab[aria-selected="true"] { color: var(--text); border-bottom-color: var(--text); }
  .tab-tools { display: flex; align-items: center; gap: 6px; }
  .seg {
    display: inline-flex; padding: 2px; border-radius: 6px;
    border: 1px solid var(--border); background: var(--surface);
  }
  .seg button {
    height: 22px; padding: 0 8px; border: none; border-radius: 4px;
    background: transparent; color: var(--muted); font-size: 11px;
  }
  .seg button.active { background: var(--surface-3); color: var(--text); }

  .panel {
    flex: 1; min-height: 0; overflow: auto; padding: 16px 20px;
    display: none; flex-direction: column; gap: 14px;
  }
  .panel.active { display: flex; }
  .panel.panel-flush { padding: 0; overflow: hidden; gap: 0; }

  .empty-stage {
    flex: 1; min-height: 260px;
    border: 1px solid var(--border); border-radius: 10px;
    background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
    background-size: 20px 20px;
    background-color: var(--surface);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 36px 24px; text-align: center; gap: 12px;
  }
  .empty-icon {
    width: 40px; height: 40px; border-radius: 10px;
    border: 1px solid var(--border); background: var(--surface-2);
    display: grid; place-items: center; font-size: 16px; color: var(--text);
  }
  .empty-stage h2 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.015em; }
  .empty-stage p { margin: 0; max-width: 440px; font-size: 12.5px; color: var(--text-2); }
  .steps { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 4px; }
  .step-pill {
    padding: 4px 10px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--bg);
    font-size: 11px; color: var(--text-2);
  }
  .step-pill strong { color: var(--text); font-weight: 600; margin-right: 4px; }

  .empty {
    border: 1px dashed var(--border); border-radius: 8px;
    padding: 32px 20px; text-align: center; color: var(--muted); font-size: 12.5px;
  }

  .file-nav {
    display: flex; gap: 6px; flex-wrap: wrap; align-items: center;
    padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px;
    background: var(--surface);
  }
  .file-pill {
    height: 24px; padding: 0 8px; border-radius: 5px;
    border: 1px solid var(--border); background: var(--bg);
    font-size: 11px; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    display: inline-flex; align-items: center; gap: 6px;
  }
  .file-pill:hover { border-color: var(--border-strong); color: var(--text); }
  .file-pill.applied { border-color: var(--ok-line); color: var(--ok-text); background: var(--ok-soft); }

  .card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px; overflow: hidden; transition: border-color .15s;
  }
  .card.highlight { border-color: var(--blue); box-shadow: 0 0 0 2px var(--blue-soft); }
  .card.applied-card { border-color: var(--ok-line); }
  .card-h {
    padding: 8px 12px; background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  }
  .file-title {
    display: flex; align-items: center; gap: 8px; min-width: 0;
    font-size: 12px; font-weight: 600;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .chev {
    width: 22px; height: 22px; padding: 0; border-radius: 5px;
    background: transparent; border-color: transparent; color: var(--muted);
  }
  .chev:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .card-sub {
    padding: 6px 12px; font-size: 12px; color: var(--text-2);
    border-bottom: 1px solid var(--border); background: var(--surface);
  }
  .card.collapsed .card-sub, .card.collapsed .diff-body { display: none; }
  .card.collapsed .card-h { border-bottom: none; }

  .diff-body { background: var(--code-bg); overflow: auto; }
  .diff-row {
    display: grid; grid-template-columns: 44px 1fr;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px; line-height: 1.55;
  }
  .ln {
    text-align: right; padding-right: 10px; color: var(--muted); opacity: .55; user-select: none;
    border-right: 1px solid var(--border-subtle);
  }
  .diff-row.add { background: var(--ok-soft); color: var(--ok-text); }
  .diff-row.del { background: var(--err-soft); color: var(--err-text); }
  .code { white-space: pre; padding: 0 12px 0 10px; }

  .split-grid {
    display: grid; grid-template-columns: 1fr 1fr; min-width: 680px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px; line-height: 1.55;
  }
  .split-col { min-width: 0; overflow: hidden; }
  .split-col:first-child { border-right: 1px solid var(--border); }
  .split-cell { display: grid; grid-template-columns: 38px 1fr; min-height: 18.6px; }
  .split-cell.add { background: var(--ok-soft); color: var(--ok-text); }
  .split-cell.del { background: var(--err-soft); color: var(--err-text); }
  .split-cell.empty { background: var(--surface); opacity: .45; }

  .action-dock {
    height: 44px; padding: 0 16px;
    background: var(--surface);
    border-top: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    flex-shrink: 0;
  }
  .dock-info {
    display: flex; align-items: center; gap: 8px;
    font-size: 11.5px; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .dock-actions { display: flex; align-items: center; gap: 6px; }

  .prose {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 8px; padding: 14px 16px; white-space: pre-wrap;
    font-size: 12.5px; line-height: 1.65;
  }
  .prose.ok { border-color: var(--ok-line); }
  .prose.fail { border-color: var(--err-line); }

  .sess-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .sess-controls .input { flex: 1; min-width: 180px; }
  .sess-item {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 10px 14px; border: 1px solid var(--border); border-radius: 8px;
    background: var(--surface); transition: border-color .12s;
  }
  .sess-item:hover { border-color: var(--border-strong); }
  .sess-prompt { font-size: 12.5px; font-weight: 500; }
  .sess-meta {
    font-size: 11px; color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; margin-top: 2px;
  }

  .toast {
    position: fixed; right: 16px; bottom: 56px;
    padding: 7px 12px; border-radius: 7px;
    background: var(--surface-3); color: var(--text);
    border: 1px solid var(--border-strong); box-shadow: var(--shadow);
    font-size: 12px; font-weight: 500;
    opacity: 0; transform: translateY(8px); pointer-events: none;
    transition: opacity .18s, transform .18s; z-index: 50;
  }
  .toast.show { opacity: 1; transform: translateY(0); }

  .ws-btn {
    height: 26px; padding: 0 8px; border-radius: 6px;
    border: 1px solid var(--border); background: var(--surface-2);
    color: var(--text); font-size: 12px; font-weight: 500;
    display: inline-flex; align-items: center; gap: 5px; max-width: 220px;
  }
  .ws-btn:hover:not(:disabled) { border-color: var(--border-strong); background: var(--hover); }
  .ws-btn .repo-name { color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0, 0, 0, .58);
    display: none; align-items: center; justify-content: center; padding: 16px; z-index: 80;
  }
  .modal-backdrop.open { display: flex; }
  .modal {
    width: 100%; max-width: 500px; border-radius: 10px;
    background: var(--surface); border: 1px solid var(--border-strong);
    box-shadow: var(--shadow); overflow: hidden;
  }
  .modal-h {
    padding: 12px 14px; border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between;
    font-size: 13.5px; font-weight: 600;
  }
  .modal-b { padding: 14px; display: flex; flex-direction: column; gap: 10px; }
  .ws-list { display: flex; flex-direction: column; gap: 6px; max-height: 220px; overflow: auto; }
  .ws-item {
    width: 100%; justify-content: space-between; text-align: left;
    height: auto; padding: 7px 10px; background: var(--bg);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px;
  }
  .ws-item.current { border-color: var(--blue-line); background: var(--blue-soft); color: var(--blue); }
  .ws-err { font-size: 12px; color: var(--err-text); background: var(--err-soft); border: 1px solid var(--err-line); border-radius: 6px; padding: 8px 10px; display: none; }
  .ws-err.show { display: block; }

  /* Files tab: edge-to-edge split-pane */
  .files-layout { display: grid; grid-template-columns: 260px minmax(0, 1fr); flex: 1; min-height: 0; height: 100%; }
  .tree-pane { display: flex; flex-direction: column; border-right: 1px solid var(--border); background: var(--surface); min-height: 0; }
  .preview-pane { display: flex; flex-direction: column; background: var(--bg); min-width: 0; min-height: 0; }
  .tree-toolbar, .preview-head {
    display: flex; align-items: center; gap: 6px;
    height: 38px; padding: 0 10px;
    border-bottom: 1px solid var(--border); flex-shrink: 0;
  }
  .preview-head { justify-content: space-between; font-size: 12px; padding: 0 14px; }
  .tree-toolbar input {
    flex: 1; min-width: 0; height: 24px; padding: 0 8px;
    font-size: 11.5px; border: 1px solid var(--border); border-radius: 5px;
    background: var(--bg); color: var(--text);
  }
  .tree-list { flex: 1; overflow: auto; padding: 6px; }
  .tree-meta {
    height: 26px; padding: 0 10px; display: flex; align-items: center;
    font-size: 11px; color: var(--muted); border-top: 1px solid var(--border-subtle); flex-shrink: 0;
  }
  .tree-dir { margin: 1px 0; }
  .tree-dir > summary {
    list-style: none; display: flex; align-items: center; gap: 6px;
    padding: 4px 6px; border-radius: 5px; font-size: 12px; font-weight: 500;
    cursor: pointer; user-select: none; color: var(--text);
  }
  .tree-dir > summary::-webkit-details-marker { display: none; }
  .tree-dir > summary:hover { background: var(--hover); }
  .tree-dir > summary .dir-chev { font-size: 10px; color: var(--muted); width: 12px; text-align: center; }
  .tree-dir-children { padding-left: 12px; border-left: 1px solid var(--border); margin-left: 10px; }
  .tree-file {
    display: flex; align-items: center; justify-content: flex-start; gap: 7px;
    width: 100%; height: auto; padding: 4px 6px; border: 0;
    background: transparent; color: var(--text-2); font-size: 12px;
    text-align: left; border-radius: 5px; cursor: pointer;
  }
  .tree-file:hover { background: var(--hover); color: var(--text); }
  .tree-file.active { background: var(--blue-soft); color: var(--text); font-weight: 500; }
  .tree-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ext-badge {
    display: inline-flex; align-items: center; justify-content: center;
    min-width: 22px; height: 15px; padding: 0 3px; border-radius: 3px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9px; font-weight: 700; flex-shrink: 0;
  }
  .ext-ts { color: #3b82f6; background: rgba(59, 130, 246, 0.14); }
  .ext-js { color: #eab308; background: rgba(234, 179, 8, 0.15); }
  .ext-md { color: #a855f7; background: rgba(168, 85, 247, 0.14); }
  .ext-json { color: #22c55e; background: rgba(34, 197, 94, 0.14); }
  .ext-css { color: #06b6d4; background: rgba(6, 182, 212, 0.14); }
  .ext-etc { color: var(--muted); background: rgba(127, 127, 127, 0.14); }
  .preview-title { display: flex; align-items: center; gap: 8px; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .preview-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .preview-body { flex: 1; overflow: auto; display: flex; flex-direction: column; background: var(--code-bg); }
  .preview-empty { margin: auto; display: flex; flex-direction: column; align-items: center; gap: 10px; color: var(--muted); font-size: 12.5px; padding: 24px; }
  .preview-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.55; padding: 8px 0; }

  @media (max-width: 960px) {
    body { overflow: auto; }
    main { grid-template-columns: 1fr; }
    .left { border-left: none; border-top: 1px solid var(--border); }
    .feed-wrap { max-height: 180px; }
    .panel { padding: 14px; }
    .files-layout { grid-template-columns: 1fr; height: auto; }
    .tree-pane { border-right: none; border-bottom: 1px solid var(--border); max-height: 300px; }
  }

  .node { transition: background .2s, color .2s; }
  .node.stopped { background: var(--warn-soft); color: var(--warn-text); }
  .node.stopped .node-dot { background: var(--warn); }
  .node.failed { background: var(--err-soft); color: var(--err-text); }
  .node.failed .node-dot { background: var(--err); }
  @media (prefers-reduced-motion: reduce) {
    .state-dot.running, .node.active .node-dot { animation: none; }
  }

  .log-time { flex-shrink: 0; color: var(--muted); opacity: .6; font-variant-numeric: tabular-nums; }
  .log-line.err { background: var(--err-soft); border-radius: 4px; padding: 1px 4px; margin: 0 -4px; }

  /* ===== Supabase-style redesign ===== */
  ::selection { background: var(--brand-soft); }
  body { font-size: 13px; letter-spacing: -.003em; }
  :focus-visible { outline: 2px solid var(--brand); outline-offset: 2px; }
  textarea:focus, .input:focus, .tree-toolbar input:focus {
    border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-soft);
  }

  header { height: 48px; background: var(--bg); }
  .mark { border-radius: 6px; background: var(--brand); color: #04130c; }
  .badge.blue { border-color: var(--brand-line); background: var(--brand-soft); color: var(--brand); }

  button { height: 28px; border-radius: 6px; background: var(--surface-3); border-color: var(--border-strong); }
  button.primary { border-color: var(--brand-line); }
  button.primary:hover:not(:disabled) { border-color: var(--brand); }
  button.success:hover:not(:disabled) { background: rgba(62, 207, 142, .18); border-color: var(--ok); }
  button.sm { height: 26px; }
  .chip.active { background: var(--brand-soft); color: var(--brand); border-color: var(--brand-line); }

  .topbar { height: 44px; background: var(--bg); }
  .tab { height: 44px; }
  .tab[aria-selected="true"] { color: var(--text); border-bottom-color: var(--brand); }
  .seg button.active { background: var(--surface-3); color: var(--text); }

  .pipeline { background: var(--bg); }
  .node { padding: 9px 4px; border-top: 2px solid transparent; }
  .node.active { border-top-color: var(--blue); }
  .node.done { border-top-color: var(--ok); }
  .node.stopped { border-top-color: var(--warn); }
  .node.failed { border-top-color: var(--err); }

  .feed-head { background: var(--bg); }
  .composer-sec { background: var(--bg); }
  .empty-stage { border-radius: 8px; background-color: var(--surface); }
  .card { border-radius: 8px; }
  .card.highlight { border-color: var(--brand); box-shadow: 0 0 0 3px var(--brand-soft); }
  .card.applied-card { border-color: var(--ok-line); }
  .file-pill:hover { border-color: var(--brand-line); }
  .tree-file.active { background: var(--brand-soft); color: var(--text); }
  .ws-item.current { border-color: var(--brand-line); background: var(--brand-soft); color: var(--brand); }
  .modal { border-radius: 12px; }
  .toast { border-radius: 8px; }

  .action-dock { height: 48px; background: var(--bg); }

  /* ===== Icon rail ===== */
  .rail {
    display: flex; flex-direction: column; align-items: center; gap: 4px;
    padding: 8px 0; background: var(--bg);
    border-right: 1px solid var(--border); min-height: 0;
  }
  .rail-btn {
    position: relative; width: 36px; height: 36px; padding: 0;
    border: 1px solid transparent; border-radius: 8px;
    background: transparent; color: var(--muted);
  }
  .rail-btn svg {
    width: 18px; height: 18px; fill: none; stroke: currentColor;
    stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; pointer-events: none;
  }
  .rail-btn:hover:not(:disabled) { background: var(--hover); color: var(--text); border-color: transparent; }
  .rail-btn[aria-selected="true"] { background: var(--brand-soft, var(--blue-soft)); color: var(--brand, var(--blue)); }
  .rail-btn[aria-selected="true"]::before {
    content: ""; position: absolute; left: -8px; top: 8px; bottom: 8px; width: 2px;
    border-radius: 2px; background: var(--brand, var(--blue));
  }
  .rail-btn.push { margin-top: auto; }
  .rail-btn::after {
    content: attr(data-label); position: absolute; left: calc(100% + 10px); top: 50%;
    transform: translateY(-50%); padding: 3px 8px; border-radius: 6px;
    background: var(--surface-3); color: var(--text); border: 1px solid var(--border-strong);
    box-shadow: var(--shadow); font-size: 11.5px; font-weight: 500;
    opacity: 0; pointer-events: none; transition: opacity .12s; z-index: 60;
  }
  .rail-btn:hover::after, .rail-btn:focus-visible::after { opacity: 1; }
  .rail-badge {
    position: absolute; top: 1px; right: 0; min-width: 15px; height: 15px; padding: 0 4px;
    border-radius: 999px; background: var(--brand, var(--blue)); color: #04130c;
    font-size: 9.5px; font-weight: 700; line-height: 15px; text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .rail-badge[hidden] { display: none; }
  .view-title { font-size: 12.5px; font-weight: 600; letter-spacing: -.01em; }

  @media (min-width: 961px) {
    main { grid-template-columns: 52px minmax(0, 1fr) 340px; }
    main.sidebar-collapsed { grid-template-columns: 52px minmax(0, 1fr); }
  }
  @media (max-width: 960px) {
    .rail { flex-direction: row; height: 44px; padding: 0 8px; border-right: none; border-bottom: 1px solid var(--border); }
    .rail-btn.push { margin-top: 0; margin-left: auto; }
    .rail-btn[aria-selected="true"]::before { display: none; }
    .rail-btn::after { display: none; }
  }
`;
