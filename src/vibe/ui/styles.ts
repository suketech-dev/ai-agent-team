export const VIBE_STYLES = `
  :root, [data-theme="dark"] {
    --bg: #000000;
    --surface: #0a0a0a;
    --surface-2: #121212;
    --surface-3: #171717;
    --hover: #1f1f1f;
    --border: #262626;
    --border-subtle: #1c1c1c;
    --border-strong: #404040;
    --text: #ededed;
    --text-2: #a1a1a1;
    --muted: #8f8f8f;
    --cta-bg: #ededed;
    --cta-text: #000000;
    --cta-hover: #ffffff;
    --ok: #30a46c;
    --ok-soft: rgba(48, 164, 108, .12);
    --ok-line: rgba(48, 164, 108, .28);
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
    --code-bg: #050505;
    --grid-dot: rgba(255, 255, 255, .055);
    --shadow: 0 12px 32px rgba(0, 0, 0, .55);
  }
  [data-theme="light"] {
    --bg: #ffffff;
    --surface: #fafafa;
    --surface-2: #f4f4f5;
    --surface-3: #ececee;
    --hover: #e4e4e7;
    --border: #e5e5e5;
    --border-subtle: #efefef;
    --border-strong: #cfcfcf;
    --text: #171717;
    --text-2: #525252;
    --muted: #5c5c5c;
    --cta-bg: #171717;
    --cta-text: #ffffff;
    --cta-hover: #000000;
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
    --code-bg: #fbfbfb;
    --grid-dot: rgba(0, 0, 0, .06);
    --shadow: 0 12px 32px rgba(0, 0, 0, .12);
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Inter", "Noto Sans Thai", "Segoe UI", system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    line-height: 1.65;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }
  :focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 999px; }
  ::-webkit-scrollbar-thumb:hover { background: var(--border-strong); }

  header {
    height: 52px;
    padding: 0 18px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-shrink: 0;
  }
  .crumb { display: flex; align-items: center; gap: 9px; font-size: 13px; min-width: 0; }
  .mark {
    width: 22px; height: 22px; border-radius: 50%;
    background: var(--cta-bg); color: var(--cta-text);
    display: grid; place-items: center; font-size: 10px; font-weight: 800;
    flex-shrink: 0;
  }
  .slash { color: var(--border-strong); font-weight: 300; }
  .repo-name { color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .crumb strong { font-weight: 600; letter-spacing: -.015em; white-space: nowrap; }
  .meta { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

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

  .state-dot {
    width: 7px; height: 7px; border-radius: 50%; background: var(--muted); flex-shrink: 0;
  }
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
    grid-template-columns: 380px minmax(0, 1fr);
    min-height: 0;
  }

  .left {
    background: var(--surface);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 16px;
    gap: 12px;
  }
  .field-label {
    display: flex; justify-content: space-between; align-items: center;
    font-size: 12px; font-weight: 500; color: var(--text-2);
  }
  .kbd {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px; color: var(--muted);
    background: var(--surface-2); border: 1px solid var(--border);
    border-radius: 4px; padding: 1px 5px;
  }
  textarea {
    width: 100%; min-height: 112px; max-height: 220px;
    padding: 11px 12px; border-radius: 8px;
    background: var(--code-bg); color: var(--text);
    border: 1px solid var(--border);
    font: inherit; font-size: 13px; line-height: 1.65;
    resize: vertical;
    transition: border-color .15s, box-shadow .15s;
  }
  textarea:hover { border-color: var(--border-strong); }
  textarea:focus { outline: none; border-color: var(--blue); box-shadow: 0 0 0 3px var(--blue-soft); }

  .presets { display: flex; gap: 6px; flex-wrap: wrap; }
  .chip {
    height: 24px; padding: 0 9px; border-radius: 999px;
    border: 1px solid var(--border); background: transparent;
    color: var(--text-2); font-size: 11px; font-weight: 500;
    cursor: pointer; display: inline-flex; align-items: center; gap: 4px;
    transition: background .12s, color .12s, border-color .12s;
  }
  .chip:hover:not(:disabled) { background: var(--surface-2); color: var(--text); border-color: var(--border-strong); }
  .chip.active { background: var(--cta-bg); color: var(--cta-text); border-color: transparent; }

  .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  select, .input {
    height: 34px; padding: 0 10px; border-radius: 7px;
    background: var(--bg); color: var(--text);
    border: 1px solid var(--border); font: inherit; font-size: 12.5px;
  }
  select:hover, .input:hover { border-color: var(--border-strong); }
  .input:focus { outline: none; border-color: var(--blue); box-shadow: 0 0 0 3px var(--blue-soft); }

  button {
    height: 34px; padding: 0 12px; border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-2); color: var(--text);
    font: inherit; font-size: 12.5px; font-weight: 500;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
    transition: background .12s, border-color .12s, color .12s, opacity .12s;
    white-space: nowrap;
  }
  button:hover:not(:disabled) { background: var(--hover); border-color: var(--border-strong); }
  button:disabled { opacity: .38; cursor: not-allowed; }
  button.primary {
    background: var(--cta-bg); color: var(--cta-text); border-color: transparent; font-weight: 600;
  }
  button.primary:hover:not(:disabled) { background: var(--cta-hover); }
  button.ghost { background: transparent; border-color: var(--border); }
  button.danger { color: var(--err-text); border-color: var(--border); background: transparent; }
  button.danger:hover:not(:disabled) { background: var(--err-soft); border-color: var(--err); }
  button.success {
    background: var(--ok-soft); color: var(--ok-text); border-color: var(--ok-line); font-weight: 600;
  }
  button.success:hover:not(:disabled) { background: rgba(48, 164, 108, .20); border-color: var(--ok); }
  button.sm { height: 26px; padding: 0 9px; font-size: 11.5px; border-radius: 6px; }

  .timer {
    margin-left: auto; font-size: 12px; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  .pipeline {
    display: grid; grid-template-columns: repeat(4, 1fr);
    border: 1px solid var(--border); border-radius: 8px; overflow: hidden;
    background: var(--code-bg);
  }
  .node {
    padding: 8px 6px; text-align: center; font-size: 11px; color: var(--muted);
    border-right: 1px solid var(--border); font-weight: 500;
    position: relative;
  }
  .node:last-child { border-right: none; }
  .node-title { display: inline-flex; align-items: center; gap: 5px; }
  .node-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--border-strong); }
  .node.active { background: var(--blue-soft); color: var(--blue); }
  .node.active .node-dot { background: var(--blue); animation: pulse 1.1s ease-in-out infinite; }
  .node.done { background: var(--ok-soft); color: var(--ok-text); }
  .node.done .node-dot { background: var(--ok); }
  .node small {
    display: block; font-size: 10.5px; opacity: .88; margin-top: 2px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }

  .feed-wrap {
    flex: 1; min-height: 0; display: flex; flex-direction: column;
    background: var(--code-bg); border: 1px solid var(--border); border-radius: 8px;
    overflow: hidden;
  }
  .feed-head {
    display: flex; align-items: center; justify-content: space-between;
    padding: 6px 10px; border-bottom: 1px solid var(--border-subtle);
    font-size: 11px; color: var(--muted); background: var(--surface);
  }
  .feed {
    flex: 1; min-height: 0; overflow: auto;
    padding: 8px 10px; font-size: 11.5px; line-height: 1.55;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    display: flex; flex-direction: column; gap: 3px;
  }
  .log-line {
    display: flex; gap: 7px; align-items: flex-start;
    color: var(--text-2); word-break: break-word;
  }
  .log-line.tool { color: var(--blue); }
  .log-line.ok { color: var(--ok-text); }
  .log-line.err { color: var(--err-text); }
  .log-line.muted { color: var(--muted); }
  .log-tag { flex-shrink: 0; opacity: .75; }

  .right { display: flex; flex-direction: column; min-height: 0; background: var(--bg); position: relative; }
  .topbar {
    height: 46px; padding: 0 20px;
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    border-bottom: 1px solid var(--border); background: var(--bg);
    flex-shrink: 0;
  }
  .tabs { display: flex; align-items: center; gap: 18px; height: 100%; }
  .tab {
    height: 46px; padding: 0 2px; border: none; border-radius: 0;
    border-bottom: 2px solid transparent; background: transparent;
    color: var(--muted); font-size: 13px; font-weight: 500;
  }
  .tab:hover:not(:disabled) { background: transparent; color: var(--text); }
  .tab[aria-selected="true"] { color: var(--text); border-bottom-color: var(--text); }
  .tab-tools { display: flex; align-items: center; gap: 8px; }
  .seg {
    display: inline-flex; padding: 2px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface);
  }
  .seg button {
    height: 24px; padding: 0 9px; border: none; border-radius: 5px;
    background: transparent; color: var(--muted); font-size: 11.5px;
  }
  .seg button.active { background: var(--surface-3); color: var(--text); }

  .panel {
    flex: 1; min-height: 0; overflow: auto; padding: 18px 20px 84px;
    display: none; flex-direction: column; gap: 14px;
  }
  .panel.active { display: flex; }

  .empty-stage {
    flex: 1; min-height: 300px;
    border: 1px solid var(--border); border-radius: 12px;
    background-image: radial-gradient(var(--grid-dot) 1px, transparent 1px);
    background-size: 20px 20px;
    background-color: var(--surface);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    padding: 40px 24px; text-align: center; gap: 14px;
  }
  .empty-icon {
    width: 44px; height: 44px; border-radius: 12px;
    border: 1px solid var(--border); background: var(--surface-2);
    display: grid; place-items: center; font-size: 18px; color: var(--text);
  }
  .empty-stage h2 { margin: 0; font-size: 16px; font-weight: 600; letter-spacing: -.015em; }
  .empty-stage p { margin: 0; max-width: 460px; font-size: 13px; color: var(--text-2); }
  .steps {
    display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-top: 6px;
  }
  .step-pill {
    padding: 5px 10px; border-radius: 999px;
    border: 1px solid var(--border); background: var(--bg);
    font-size: 11.5px; color: var(--text-2);
  }
  .step-pill strong { color: var(--text); font-weight: 600; margin-right: 4px; }

  .empty {
    border: 1px dashed var(--border); border-radius: 10px;
    padding: 36px 24px; text-align: center; color: var(--muted); font-size: 13px;
  }

  .file-nav {
    display: flex; gap: 6px; flex-wrap: wrap; align-items: center;
    padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px;
    background: var(--surface);
  }
  .file-pill {
    height: 26px; padding: 0 9px; border-radius: 6px;
    border: 1px solid var(--border); background: var(--bg);
    font-size: 11.5px; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    display: inline-flex; align-items: center; gap: 6px;
  }
  .file-pill:hover { border-color: var(--border-strong); color: var(--text); }
  .file-pill.applied { border-color: var(--ok-line); color: var(--ok-text); background: var(--ok-soft); }

  .card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 10px; overflow: hidden;
    transition: border-color .15s;
  }
  .card.highlight { border-color: var(--blue); box-shadow: 0 0 0 3px var(--blue-soft); }
  .card.applied-card { border-color: var(--ok-line); }
  .card-h {
    padding: 9px 12px; background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  }
  .file-title {
    display: flex; align-items: center; gap: 8px; min-width: 0;
    font-size: 12.5px; font-weight: 600;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .chev {
    width: 24px; height: 24px; padding: 0; border-radius: 5px;
    background: transparent; border-color: transparent; color: var(--muted);
  }
  .chev:hover:not(:disabled) { background: var(--hover); color: var(--text); }
  .card-sub {
    padding: 7px 14px; font-size: 12px; color: var(--text-2);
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
  .split-cell {
    display: grid; grid-template-columns: 38px 1fr; min-height: 18.6px;
  }
  .split-cell.add { background: var(--ok-soft); color: var(--ok-text); }
  .split-cell.del { background: var(--err-soft); color: var(--err-text); }
  .split-cell.empty { background: var(--surface); opacity: .45; }

  .action-dock {
    position: absolute; left: 0; right: 0; bottom: 0;
    padding: 10px 20px;
    background: var(--surface);
    border-top: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    z-index: 10;
  }
  .dock-info {
    display: flex; align-items: center; gap: 8px;
    font-size: 12px; color: var(--text-2);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .dock-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

  .prose {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 10px; padding: 16px 18px; white-space: pre-wrap;
    font-size: 13px; line-height: 1.7;
  }
  .prose.ok { border-color: var(--ok-line); }
  .prose.fail { border-color: var(--err-line); }

  .sess-controls { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .sess-controls .input { flex: 1; min-width: 180px; }
  .sess-item {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px;
    background: var(--surface);
    transition: border-color .12s;
  }
  .sess-item:hover { border-color: var(--border-strong); }
  .sess-prompt { font-size: 13px; font-weight: 500; }
  .sess-meta {
    font-size: 11.5px; color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    margin-top: 2px;
  }

  .toast {
    position: fixed; right: 20px; bottom: 68px;
    padding: 8px 14px; border-radius: 8px;
    background: var(--surface-3); color: var(--text);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow);
    font-size: 12.5px; font-weight: 500;
    opacity: 0; transform: translateY(8px); pointer-events: none;
    transition: opacity .18s, transform .18s;
    z-index: 50;
  }
  .toast.show { opacity: 1; transform: translateY(0); }

  @media (max-width: 960px) {
    body { overflow: auto; }
    main { grid-template-columns: 1fr; }
    .left { border-right: none; border-bottom: 1px solid var(--border); }
    .feed-wrap { max-height: 200px; }
    .action-dock { position: sticky; }
    .panel { padding: 14px 14px 20px; }
    .topbar { padding: 0 14px; }
  }

  .ws-btn {
    height: 28px; padding: 0 9px; border-radius: 7px;
    border: 1px solid var(--border); background: var(--surface-2);
    color: var(--text); font-size: 12.5px; font-weight: 500;
    display: inline-flex; align-items: center; gap: 6px;
    max-width: 240px;
  }
  .ws-btn:hover:not(:disabled) { border-color: var(--border-strong); background: var(--hover); }
  .ws-btn .repo-name { color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0, 0, 0, .58);
    display: none; align-items: center; justify-content: center;
    padding: 16px; z-index: 80;
  }
  .modal-backdrop.open { display: flex; }
  .modal {
    width: 100%; max-width: 520px; border-radius: 12px;
    background: var(--surface); border: 1px solid var(--border-strong);
    box-shadow: var(--shadow); overflow: hidden;
  }
  .modal-h {
    padding: 14px 16px; border-bottom: 1px solid var(--border);
    display: flex; align-items: center; justify-content: space-between;
    font-size: 14px; font-weight: 600;
  }
  .modal-b { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
  .ws-list { display: flex; flex-direction: column; gap: 6px; max-height: 220px; overflow: auto; }
  .ws-item {
    width: 100%; justify-content: space-between; text-align: left;
    height: auto; padding: 8px 10px; background: var(--bg);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px;
  }
  .ws-item.current { border-color: var(--blue-line); background: var(--blue-soft); color: var(--blue); }
  .ws-err { font-size: 12px; color: var(--err-text); background: var(--err-soft); border: 1px solid var(--err-line); border-radius: 7px; padding: 8px 10px; display: none; }
  .ws-err.show { display: block; }

.files-layout { display: grid; grid-template-columns: 300px 1fr; gap: 12px; height: calc(100vh - 210px); min-height: 420px; }
@media (max-width: 820px) { .files-layout { grid-template-columns: 1fr; height: auto; } }
.tree-pane, .preview-pane { display: flex; flex-direction: column; border: 1px solid var(--border); border-radius: 10px; background: var(--panel, transparent); overflow: hidden; }
.tree-toolbar { display: flex; gap: 6px; padding: 8px; border-bottom: 1px solid var(--border); }
.tree-toolbar input { flex: 1; min-width: 0; padding: 5px 8px; font-size: 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--bg); color: var(--text); }
.tree-meta { padding: 4px 10px; font-size: 11px; color: var(--muted); border-bottom: 1px solid var(--border); }
.tree-list { flex: 1; overflow: auto; padding: 6px; }
.tree-dir { margin: 1px 0; }
.tree-dir > summary { list-style: none; display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 6px; font-size: 12.5px; font-weight: 500; cursor: pointer; user-select: none; }
.tree-dir > summary::-webkit-details-marker { display: none; }
.tree-dir > summary:hover { background: rgba(127, 127, 127, 0.12); }
.tree-dir > summary .dir-chev { font-size: 10px; color: var(--muted); width: 12px; text-align: center; }
.tree-dir-children { padding-left: 14px; border-left: 1px solid var(--border); margin-left: 10px; }
.tree-file { display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 8px; border: 0; background: transparent; color: inherit; font-size: 12.5px; text-align: left; border-radius: 6px; cursor: pointer; }
.tree-file:hover { background: rgba(127, 127, 127, 0.12); }
.tree-file.active { background: rgba(59, 130, 246, 0.16); font-weight: 500; }
.tree-file-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ext-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 16px; padding: 0 4px; border-radius: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 9.5px; font-weight: 700; flex-shrink: 0; }
.ext-ts { color: #3b82f6; background: rgba(59, 130, 246, 0.14); }
.ext-js { color: #eab308; background: rgba(234, 179, 8, 0.15); }
.ext-md { color: #a855f7; background: rgba(168, 85, 247, 0.14); }
.ext-json { color: #22c55e; background: rgba(34, 197, 94, 0.14); }
.ext-css { color: #06b6d4; background: rgba(6, 182, 212, 0.14); }
.ext-etc { color: var(--muted, #888); background: rgba(127, 127, 127, 0.14); }
.preview-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); font-size: 12px; }
.preview-title { display: flex; align-items: center; gap: 8px; min-width: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.preview-title span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.preview-body { flex: 1; overflow: auto; }
.preview-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 1.5; padding: 8px 0; }
`;
