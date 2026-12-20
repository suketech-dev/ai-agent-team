const escServer = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));

export function renderVibeHtml(params: {
  csrfToken: string;
  repoName: string;
  modelName: string;
}): string {
  return `<!doctype html>
<html lang="th" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AI Agent Team — Vibe Studio</title>
<style>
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
</style>
</head>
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
    <button id="themeBtn" class="ghost sm" type="button" aria-label="สลับธีม Light/Dark">Light</button>
  </div>
</header>

<main>
  <section class="left" aria-label="Prompt Composer">
    <label class="field-label" for="prompt">
      <span>Instruction</span>
      <span><span class="kbd">⌘↵</span> Run · <span class="kbd">Esc</span> Stop</span>
    </label>
    <textarea id="prompt" placeholder="อธิบายสิ่งที่ต้องการให้ทีม AI เสนอการแก้ไข (Review-First ก่อนเขียนลงไฟล์จริง)..."></textarea>

    <div class="presets" aria-label="Quick prompts">
      <button type="button" class="chip" data-preset="Refactor โค้ดส่วนที่ซับซ้อนให้กระชับและอ่านง่ายขึ้นโดยไม่เปลี่ยนพฤติกรรม">Refactor</button>
      <button type="button" class="chip" data-preset="เพิ่ม unit tests ครอบคลุม edge cases สำคัญของโมดูลที่เกี่ยวข้อง">Add tests</button>
      <button type="button" class="chip" data-preset="ตรวจสอบและแก้ bug พร้อมอธิบายสาเหตุที่พบ">Fix bug</button>
      <button type="button" class="chip" data-preset="Audit ความปลอดภัยและจุดเสี่ยงในไฟล์หลัก แล้วเสนอ patch ที่ปลอดภัยที่สุด">Security audit</button>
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

    <div class="pipeline" role="list" aria-label="Agent pipeline">
      <div class="node" id="st-architect" role="listitem"><span class="node-title"><span class="node-dot"></span>Architect</span><small>idle</small></div>
      <div class="node" id="st-builder" role="listitem"><span class="node-title"><span class="node-dot"></span>Builder</span><small>idle</small></div>
      <div class="node" id="st-reviewer" role="listitem"><span class="node-title"><span class="node-dot"></span>Reviewer</span><small>idle</small></div>
      <div class="node" id="st-qa" role="listitem"><span class="node-title"><span class="node-dot"></span>QA</span><small>idle</small></div>
    </div>

    <div class="feed-wrap">
      <div class="feed-head">
        <span>Activity Log</span>
        <button id="clearLogBtn" class="ghost sm" type="button" style="height:20px;padding:0 6px;font-size:10.5px;">Clear</button>
      </div>
      <div id="status" class="feed" role="log" aria-live="polite">
        <div class="log-line muted"><span class="log-tag">●</span><span>Ready. Changes are staged for review before touching disk.</span></div>
      </div>
    </div>
  </section>

  <section class="right" aria-label="Workspace">
    <div class="topbar">
      <nav class="tabs" role="tablist" aria-label="Views">
        <button class="tab" role="tab" aria-selected="true" data-tab="diffs" id="tabDiffs">Diffs (0)</button>
        <button class="tab" role="tab" aria-selected="false" data-tab="notes" id="tabNotes">Team Notes</button>
        <button class="tab" role="tab" aria-selected="false" data-tab="verify" id="tabVerify">Verify</button>
        <button class="tab" role="tab" aria-selected="false" data-tab="sessions" id="tabSessions">Sessions</button>
      </nav>
      <div class="tab-tools" id="diffTools">
        <div class="seg" role="group" aria-label="Diff layout">
          <button type="button" id="viewUnified" class="active">Unified</button>
          <button type="button" id="viewSplit">Split</button>
        </div>
        <button type="button" class="ghost sm" id="toggleAllBtn" disabled>Collapse All</button>
      </div>
    </div>

    <div class="panel active" role="tabpanel" id="panel-diffs" aria-labelledby="tabDiffs">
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

    <div class="panel" role="tabpanel" id="panel-notes" aria-labelledby="tabNotes">
      <div class="empty">Architect plan, Reviewer verdict, and QA checklist will appear here.</div>
    </div>

    <div class="panel" role="tabpanel" id="panel-verify" aria-labelledby="tabVerify">
      <div class="empty">Verification output (typecheck &amp; test) will appear here after accepting edits.</div>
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

    <div class="action-dock" aria-label="Review actions">
      <div class="dock-info" id="dockSummary">No active changes</div>
      <div class="dock-actions">
        <button id="undoBtn" class="ghost" type="button" disabled>Undo</button>
        <button id="fixBtn" class="ghost" type="button" disabled>Auto-Fix</button>
        <button id="rejectBtn" class="danger" type="button" disabled>Reject</button>
        <button id="acceptBtn" class="success" type="button" disabled>Accept All &amp; Verify</button>
      </div>
    </div>
  </section>
</main>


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
        <button id="wsSwitchBtn" class="primary" type="button">Switch</button>
      </div>
      <div id="wsError" class="ws-err" role="alert"></div>
      <div style="font-size:11.5px;color:var(--muted);">Recent projects</div>
      <div id="wsRecentList" class="ws-list"></div>
    </div>
  </div>
</div>

<div id="toast" class="toast" role="status" aria-live="polite"></div>

<script>
const TOKEN = ${JSON.stringify(params.csrfToken)};
const el = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

let currentSessionId = null;
let lastVerifyOutput = "";
let activeAbort = null;
let timerHandle = null;
let diffMode = localStorage.getItem("vibe_diff_mode") || "unified";
let stagedEdits = new Map();
let appliedPaths = new Set();
let allSessions = [];
let sessFilter = "all";
let allCollapsed = false;
let toastTimer = null;

function showToast(msg) {
  const t = el("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
}

function setHeaderState(kind, label) {
  el("headerDot").className = "state-dot " + kind;
  el("headerStateText").textContent = label;
}

function appendLog(text, kind) {
  const line = document.createElement("div");
  line.className = "log-line " + (kind || "");
  const tag = kind === "tool" ? "→" : kind === "ok" ? "✓" : kind === "err" ? "!" : "●";
  line.innerHTML = '<span class="log-tag">' + tag + '</span><span>' + esc(text) + '</span>';
  const feed = el("status");
  feed.appendChild(line);
  feed.scrollTop = feed.scrollHeight;
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("vibe_theme", theme);
  el("themeBtn").textContent = theme === "dark" ? "Light" : "Dark";
}
applyTheme(localStorage.getItem("vibe_theme") || "dark");
el("themeBtn").onclick = () => {
  applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
};

function selectTab(name) {
  document.querySelectorAll(".tab").forEach((b) => {
    b.setAttribute("aria-selected", b.dataset.tab === name ? "true" : "false");
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("active", p.id === "panel-" + name);
  });
  el("diffTools").style.visibility = name === "diffs" ? "visible" : "hidden";
  if (name === "sessions") loadSessions();
}
document.querySelectorAll(".tab").forEach((b) => {
  b.onclick = () => selectTab(b.dataset.tab);
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.onclick = () => {
    el("prompt").value = btn.getAttribute("data-preset") || "";
    el("prompt").focus();
  };
});

el("clearLogBtn").onclick = () => {
  el("status").innerHTML = "";
  appendLog("Log cleared.", "muted");
};

function applyDiffMode(mode) {
  diffMode = mode;
  localStorage.setItem("vibe_diff_mode", mode);
  el("viewUnified").classList.toggle("active", mode === "unified");
  el("viewSplit").classList.toggle("active", mode === "split");
  rerenderAllDiffs();
}
el("viewUnified").onclick = () => applyDiffMode("unified");
el("viewSplit").onclick = () => applyDiffMode("split");
el("viewUnified").classList.toggle("active", diffMode === "unified");
el("viewSplit").classList.toggle("active", diffMode === "split");

el("toggleAllBtn").onclick = () => {
  allCollapsed = !allCollapsed;
  document.querySelectorAll("#panel-diffs .card").forEach((c) => {
    c.classList.toggle("collapsed", allCollapsed);
    const chev = c.querySelector(".chev");
    if (chev) chev.textContent = allCollapsed ? "▸" : "▾";
  });
  el("toggleAllBtn").textContent = allCollapsed ? "Expand All" : "Collapse All";
};

function startTimer() {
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
}

function renderSessionList() {
  const box = el("sessList");
  const q = (el("sessSearch").value || "").trim().toLowerCase();
  const filtered = allSessions.filter((s) => {
    if (sessFilter !== "all" && s.status !== sessFilter) return false;
    if (q && !String(s.prompt || "").toLowerCase().includes(q) && !String(s.id || "").toLowerCase().includes(q)) return false;
    return true;
  });
  if (!filtered.length) {
    box.innerHTML = '<div class="empty">No matching sessions.</div>';
    return;
  }
  box.innerHTML = filtered.map((s) => {
    const cls = s.status === "applied" ? "ok" : s.status === "rejected" ? "err" : s.status === "partial" ? "warn" : "";
    return '<div class="sess-item">' +
      '<div><div class="sess-prompt">' + esc(String(s.prompt || "").slice(0, 110)) + '</div>' +
      '<div class="sess-meta">' + esc(s.id) + ' · ' + esc(s.mode) + ' · ' + esc(s.fileCount) + ' file(s)</div></div>' +
      '<span class="badge ' + cls + '">' + esc(s.status) + '</span>' +
    '</div>';
  }).join("");
}

el("sessSearch").addEventListener("input", renderSessionList);
document.querySelectorAll("#sessFilters [data-filter]").forEach((btn) => {
  btn.onclick = () => {
    sessFilter = btn.getAttribute("data-filter") || "all";
    document.querySelectorAll("#sessFilters [data-filter]").forEach((b) => b.classList.toggle("active", b === btn));
    renderSessionList();
  };
});

async function loadSessions() {
  const box = el("sessList");
  try {
    const res = await fetch("/api/vibe/sessions");
    const data = await res.json();
    allSessions = data.sessions || [];
    renderSessionList();
  } catch (err) {
    box.innerHTML = '<div class="prose fail">' + esc(err?.message || String(err)) + '</div>';
  }
}

function countDiffStats(diff) {
  let add = 0, del = 0;
  String(diff || "").split("\\n").forEach((line) => {
    if (line.startsWith("+")) add++;
    else if (line.startsWith("-")) del++;
  });
  return { add, del };
}

function updateSummaryDock() {
  const count = stagedEdits.size;
  let totalAdd = 0, totalDel = 0;
  stagedEdits.forEach((edit) => {
    const st = countDiffStats(edit.diff);
    totalAdd += st.add;
    totalDel += st.del;
  });
  el("tabDiffs").textContent = "Diffs (" + count + ")";
  el("toggleAllBtn").disabled = count === 0;
  if (count === 0) {
    el("dockSummary").textContent = "No active changes";
    return;
  }
  const applied = appliedPaths.size;
  el("dockSummary").innerHTML =
    '<span>' + count + ' file(s)</span>' +
    '<span class="badge ok">+' + totalAdd + '</span>' +
    '<span class="badge err">-' + totalDel + '</span>' +
    (applied > 0 ? '<span class="badge blue">' + applied + ' applied</span>' : '');
}

function buildUnifiedHtml(diff) {
  const lines = String(diff || "").split("\\n");
  return lines.map((line, i) => {
    let cls = "";
    if (line.startsWith("+")) cls = "add";
    else if (line.startsWith("-")) cls = "del";
    return '<div class="diff-row ' + cls + '"><span class="ln">' + (i + 1) + '</span><span class="code">' + esc(line) + '</span></div>';
  }).join("");
}

function buildSplitHtml(diff) {
  const lines = String(diff || "").split("\\n");
  const leftRows = [];
  const rightRows = [];
  let lNum = 1, rNum = 1;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("-")) {
      const dels = [];
      const adds = [];
      while (i < lines.length && lines[i].startsWith("-")) { dels.push(lines[i++]); }
      while (i < lines.length && lines[i].startsWith("+")) { adds.push(lines[i++]); }
      const n = Math.max(dels.length, adds.length);
      for (let k = 0; k < n; k++) {
        if (k < dels.length) leftRows.push('<div class="split-cell del"><span class="ln">' + (lNum++) + '</span><span class="code">' + esc(dels[k]) + '</span></div>');
        else leftRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
        if (k < adds.length) rightRows.push('<div class="split-cell add"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(adds[k]) + '</span></div>');
        else rightRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
      }
    } else if (line.startsWith("+")) {
      leftRows.push('<div class="split-cell empty"><span class="ln"></span><span class="code"></span></div>');
      rightRows.push('<div class="split-cell add"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      i++;
    } else {
      leftRows.push('<div class="split-cell"><span class="ln">' + (lNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      rightRows.push('<div class="split-cell"><span class="ln">' + (rNum++) + '</span><span class="code">' + esc(line) + '</span></div>');
      i++;
    }
  }
  return '<div class="split-grid"><div class="split-col">' + leftRows.join("") + '</div><div class="split-col">' + rightRows.join("") + '</div></div>';
}

function renderFileNav() {
  const panel = el("panel-diffs");
  let nav = el("fileNav");
  if (stagedEdits.size === 0) {
    if (nav) nav.remove();
    return;
  }
  if (!nav) {
    nav = document.createElement("div");
    nav.id = "fileNav";
    nav.className = "file-nav";
    panel.prepend(nav);
  }
  nav.innerHTML = "";
  stagedEdits.forEach((edit) => {
    const st = countDiffStats(edit.diff);
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "file-pill" + (appliedPaths.has(edit.path) ? " applied" : "");
    pill.innerHTML = '<span>' + esc(edit.path) + '</span><span style="color:var(--ok-text)">+' + st.add + '</span><span style="color:var(--err-text)">-' + st.del + '</span>';
    pill.onclick = () => {
      const card = panel.querySelector('[data-path="' + CSS.escape(edit.path) + '"]');
      if (card) {
        card.classList.remove("collapsed");
        card.scrollIntoView({ behavior: "smooth", block: "nearest" });
        card.classList.add("highlight");
        setTimeout(() => card.classList.remove("highlight"), 1100);
      }
    };
    nav.appendChild(pill);
  });
}

function renderDiffCard(edit) {
  stagedEdits.set(edit.path, edit);
  const st = countDiffStats(edit.diff);
  const isApplied = appliedPaths.has(edit.path);
  const bodyHtml = diffMode === "split" ? buildSplitHtml(edit.diff) : buildUnifiedHtml(edit.diff);
  const actionCls = edit.action === "create" ? "ok" : edit.action === "delete" ? "err" : "blue";

  const card = document.createElement("article");
  card.className = "card" + (isApplied ? " applied-card" : "") + (allCollapsed ? " collapsed" : "");
  card.setAttribute("data-path", edit.path);
  card.innerHTML =
    '<div class="card-h">' +
      '<div class="file-title">' +
        '<button type="button" class="chev" aria-label="Toggle file">' + (allCollapsed ? "▸" : "▾") + '</button>' +
        '<span>' + esc(edit.path) + '</span>' +
        '<span class="badge ' + actionCls + '">' + esc(edit.action) + '</span>' +
      '</div>' +
      '<div class="row">' +
        '<span class="badge ok">+' + st.add + '</span>' +
        '<span class="badge err">-' + st.del + '</span>' +
        '<button type="button" class="sm ghost copy-btn">Copy</button>' +
        '<button type="button" class="sm success accept-one-btn"' + (isApplied ? " disabled" : "") + '>' + (isApplied ? "Applied" : "Accept") + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="card-sub">' + esc(edit.reason) + '</div>' +
    '<div class="diff-body">' + bodyHtml + '</div>';

  card.querySelector(".chev").onclick = () => {
    const collapsed = card.classList.toggle("collapsed");
    card.querySelector(".chev").textContent = collapsed ? "▸" : "▾";
  };
  card.querySelector(".copy-btn").onclick = async () => {
    try {
      await navigator.clipboard?.writeText(edit.diff || "");
      showToast("Copied diff: " + edit.path);
    } catch {
      showToast("Copy failed");
    }
  };
  card.querySelector(".accept-one-btn").onclick = () => acceptFiles([edit.path]);

  const panel = el("panel-diffs");
  const empty = panel.querySelector(".empty-stage, .empty");
  if (empty) empty.remove();
  renderFileNav();
  const prev = panel.querySelector('[data-path="' + CSS.escape(edit.path) + '"]');
  if (prev) prev.replaceWith(card);
  else panel.appendChild(card);

  updateSummaryDock();
}

function rerenderAllDiffs() {
  if (stagedEdits.size === 0) return;
  const panel = el("panel-diffs");
  panel.querySelectorAll(".card").forEach((c) => c.remove());
  stagedEdits.forEach((edit) => renderDiffCard(edit));
}

async function acceptFiles(paths) {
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
    } else {
      setHeaderState("ready", "Ready");
    }
  } catch (err) {
    const aborted = err?.name === "AbortError";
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
};

async function loadWorkspace() {
  const res = await fetch("/api/vibe/workspace");
  const data = await res.json();
  el("repoNameLabel").textContent = data.repoName || "workspace";
  el("wsCurrentPath").textContent = data.repoRoot || "";
  el("wsPathInput").value = data.repoRoot || "";
  const list = el("wsRecentList");
  list.innerHTML = "";
  (data.recent || []).forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ws-item" + (p === data.repoRoot ? " current" : "");
    btn.innerHTML = '<span style="overflow:hidden;text-overflow:ellipsis;">' + esc(p) + '</span>' + (p === data.repoRoot ? '<span class="badge blue">active</span>' : '');
    btn.onclick = () => switchWorkspace(p);
    list.appendChild(btn);
  });
}

async function openWorkspaceModal() {
  el("wsError").classList.remove("show");
  el("wsModal").classList.add("open");
  try {
    await loadWorkspace();
    el("wsPathInput").focus();
    el("wsPathInput").select();
  } catch (err) {
    el("wsError").textContent = err?.message || String(err);
    el("wsError").classList.add("show");
  }
}

function closeWorkspaceModal() {
  el("wsModal").classList.remove("open");
  el("wsBtn")?.focus();
}

async function switchWorkspace(targetPath) {
  const errBox = el("wsError");
  errBox.classList.remove("show");
  el("wsSwitchBtn").disabled = true;
  try {
    const res = await fetch("/api/vibe/workspace", {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-token": TOKEN },
      body: JSON.stringify({ path: targetPath }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Cannot switch workspace");
    currentSessionId = null;
    lastVerifyOutput = "";
    stagedEdits = new Map();
    appliedPaths = new Set();
    resetPipeline();
    el("repoNameLabel").textContent = data.repoName || "workspace";
    el("panel-diffs").innerHTML = '<div class="empty-stage"><div class="empty-icon" aria-hidden="true">Δ</div><h2>Switched to ' + esc(data.repoName) + '</h2><p>ทุกการแก้ไขจะถูกจำกัดให้อยู่ใน ' + esc(data.repoRoot) + ' และต้องกด Accept ก่อนเขียนไฟล์จริง</p></div>';
    el("panel-notes").innerHTML = '<div class="empty">Architect plan, Reviewer verdict, and QA checklist will appear here.</div>';
    el("panel-verify").innerHTML = '<div class="empty">Verification output will appear here after accepting edits.</div>';
    el("acceptBtn").disabled = true;
    el("fixBtn").disabled = true;
    el("rejectBtn").disabled = true;
    el("undoBtn").disabled = true;
    updateSummaryDock();
    setHeaderState("ready", "Ready");
    appendLog("Switched workspace -> " + data.repoRoot, "ok");
    showToast("Workspace: " + data.repoName);
    closeWorkspaceModal();
    if (document.querySelector('[data-tab="sessions"]')?.getAttribute("aria-selected") === "true") {
      loadSessions();
    }
  } catch (err) {
    errBox.textContent = err?.message || String(err);
    errBox.classList.add("show");
  } finally {
    el("wsSwitchBtn").disabled = false;
  }
}

el("wsBtn").onclick = openWorkspaceModal;
el("wsCloseBtn").onclick = closeWorkspaceModal;
el("wsModal").onclick = (e) => { if (e.target === el("wsModal")) closeWorkspaceModal(); };
el("wsSwitchBtn").onclick = () => switchWorkspace(el("wsPathInput").value.trim());
el("wsPathInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); switchWorkspace(el("wsPathInput").value.trim()); }
});
</script>
</body>
</html>`;
}