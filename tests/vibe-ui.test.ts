import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { renderVibeHtml } from "../src/vibe/ui.js";
import { renderVibeScript } from "../src/vibe/ui/client-script.js";
import { isDeniedRelativePath, resolveSafeRepoPath } from "../src/adapters/path-guard.js";
import { listSessions, loadSession, saveSession } from "../src/vibe/session-store.js";

const tempDirs: string[] = [];
function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-ui-test-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("Vibe UI rendering & client script", () => {
  it("generates syntactically valid browser JavaScript", () => {
    const js = renderVibeScript({ csrfToken: "test-token-123" });
    expect(() => new Function(js)).not.toThrow();
    expect(js).toContain("loadProjectFiles");
    expect(js).toContain("setSidebarCollapsed");
  });

  it("renders Files tab as default active landing view with collapsible AI panel", () => {
    const html = renderVibeHtml({
      csrfToken: "test-token-123",
      repoName: "demo-repo",
      modelName: "gemini-3.8-flash",
    });
    expect(html).toContain('aria-selected="true" data-tab="files"');
    expect(html).toContain('id="panel-files"');
    expect(html).toContain('id="sidebarToggleBtn"');
  });
});

describe("Path guard & session store regressions", () => {
  it("blocks .DS_Store and broken symlinks escaping the repo", () => {
    expect(isDeniedRelativePath(".DS_Store")).toBe(true);
    expect(isDeniedRelativePath("src/.DS_Store")).toBe(true);

    const repo = makeTempDir();
    const linkPath = path.join(repo, "escape-link.txt");
    fs.symlinkSync(path.join(os.tmpdir(), "nonexistent-outside-target.txt"), linkPath);

    const res = resolveSafeRepoPath(repo, "escape-link.txt");
    expect(res.ok).toBe(false);
  });

  it("saves, loads, and lists sessions safely even with invalid IDs", () => {
    const repo = makeTempDir();
    saveSession(repo, {
      id: "sess_01",
      prompt: "Add Files tab",
      mode: "fast",
      createdAt: "2026-12-20T14:00:00.000Z",
      status: "pending",
      appliedPaths: [],
      edits: [],
    });

    const loaded = loadSession(repo, "sess_01");
    expect(loaded?.prompt).toBe("Add Files tab");
    expect(loadSession(repo, "../etc/passwd")).toBeNull();

    const list = listSessions(repo);
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe("sess_01");
  });
});
