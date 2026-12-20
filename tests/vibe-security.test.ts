import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadSession, saveSession } from "../src/vibe/session-store.js";
import { renderVibeHtml } from "../src/vibe/ui.js";
import { executeVibeTool, type StagedEdit } from "../src/vibe/tools.js";

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-sec-"));
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src", "index.ts"), "export const a = 1;\n", "utf8");
  fs.writeFileSync(path.join(dir, ".env"), "SECRET=123\n", "utf8");
  return dir;
}

describe("vibe v2 security & regression guards", () => {
  it("rejects invalid/empty sanitized session ids", () => {
    const repo = makeTempRepo();
    expect(loadSession(repo, "!!!")).toBeNull();
    expect(loadSession(repo, "")).toBeNull();
    expect(() =>
      saveSession(repo, {
        id: "!!!",
        prompt: "bad",
        mode: "fast",
        createdAt: new Date().toISOString(),
        status: "pending",
        appliedPaths: [],
        edits: [],
      })
    ).toThrow("Invalid session id");
  });

  it("persists partial session status accurately", () => {
    const repo = makeTempRepo();
    saveSession(repo, {
      id: "sess-partial",
      prompt: "two files",
      mode: "team",
      createdAt: new Date().toISOString(),
      status: "partial",
      appliedPaths: ["src/index.ts"],
      edits: [],
    });
    const loaded = loadSession(repo, "sess-partial");
    expect(loaded?.status).toBe("partial");
    expect(loaded?.appliedPaths).toEqual(["src/index.ts"]);
  });

  it("escapes repoName and modelName server-side in renderVibeHtml", () => {
    const html = renderVibeHtml({
      csrfToken: "tok123",
      repoName: '<script>alert("x")</script>',
      modelName: 'gemini"><img src=x>',
    });
    expect(html).not.toContain('<script>alert("x")</script>');
    expect(html).not.toContain('"><img src=x>');
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img src=x&gt;");
  });

  it("hides .env in list_files and stages delete without touching disk", () => {
    const repo = makeTempRepo();
    const staged = new Map<string, StagedEdit>();
    const listRes = executeVibeTool(repo, staged, "list_files", {}, () => {}) as { files: string[] };
    expect(listRes.files).toContain("src/index.ts");
    expect(listRes.files).not.toContain(".env");

    const delRes = executeVibeTool(
      repo,
      staged,
      "propose_delete",
      { path: "src/index.ts", reason: "cleanup" },
      () => {}
    );
    expect(delRes.staged).toBe(true);
    expect(fs.existsSync(path.join(repo, "src", "index.ts"))).toBe(true);

    const readAfter = executeVibeTool(repo, staged, "read_file", { path: "src/index.ts" }, () => {});
    expect("error" in readAfter).toBe(true);
  });
});
