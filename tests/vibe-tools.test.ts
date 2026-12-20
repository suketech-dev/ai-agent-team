import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { executeVibeTool, type StagedEdit, type VibeEvent } from "../src/vibe/tools.js";
import { loadRepoSkills } from "../src/vibe/skills-loader.js";
import { loadSession, saveSession, listSessions } from "../src/vibe/session-store.js";

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-test-"));
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });
  fs.writeFileSync(path.join(dir, "src", "app.ts"), 'export const x = 1;\n', "utf8");
  return dir;
}

describe("vibe v2 core", () => {
  it("stages edits in memory without writing to disk (Review-First)", () => {
    const repo = makeTempRepo();
    const staged = new Map<string, StagedEdit>();
    const events: VibeEvent[] = [];

    const res = executeVibeTool(
      repo,
      staged,
      "propose_edit",
      { path: "src/app.ts", reason: "bump x", content: "export const x = 2;\n" },
      (ev) => events.push(ev)
    );

    expect(res.staged).toBe(true);
    expect(staged.get("src/app.ts")?.action).toBe("update");
    expect(events.some((e) => e.type === "staged_edit")).toBe(true);
    expect(fs.readFileSync(path.join(repo, "src", "app.ts"), "utf8")).toBe("export const x = 1;\n");
  });

  it("blocks .env access and path traversal", () => {
    const repo = makeTempRepo();
    const staged = new Map<string, StagedEdit>();
    const envRes = executeVibeTool(repo, staged, "read_file", { path: ".env" }, () => {});
    const travRes = executeVibeTool(repo, staged, "propose_edit", {
      path: "../outside.ts",
      reason: "bad",
      content: "nope",
    }, () => {});

    expect("error" in envRes).toBe(true);
    expect("error" in travRes).toBe(true);
    expect(staged.size).toBe(0);
  });

  it("loads SKILL.md frontmatter from skills/", () => {
    const repo = makeTempRepo();
    const sDir = path.join(repo, "skills", "demo");
    fs.mkdirSync(sDir, { recursive: true });
    fs.writeFileSync(
      path.join(sDir, "SKILL.md"),
      "---\nname: demo-skill\ndescription: Demo\n---\nAlways test.",
      "utf8"
    );
    const loaded = loadRepoSkills(repo);
    expect(loaded.get("demo-skill")?.body).toBe("Always test.");
  });

  it("persists and lists vibe sessions", () => {
    const repo = makeTempRepo();
    saveSession(repo, {
      id: "sess-1",
      prompt: "add test",
      mode: "team",
      createdAt: new Date().toISOString(),
      status: "pending",
      appliedPaths: [],
      edits: [],
    });
    expect(loadSession(repo, "sess-1")?.prompt).toBe("add test");
    expect(listSessions(repo).length).toBe(1);
  });
});
