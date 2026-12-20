import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveSafeRepoPath } from "../src/adapters/path-guard.js";
import { buildLineDiff } from "../src/vibe/tools.js";

describe("resolveSafeRepoPath", () => {
  const repoRoot = path.join(os.tmpdir(), "vibe-path-guard-check");

  it("allows normal relative paths inside repo", () => {
    const res = resolveSafeRepoPath(repoRoot, "src/vibe/tools.ts");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.relPosix).toBe("src/vibe/tools.ts");
    }
  });

  it("blocks path traversal, absolute paths, and .env", () => {
    expect(resolveSafeRepoPath(repoRoot, "../outside.txt").ok).toBe(false);
    expect(resolveSafeRepoPath(repoRoot, "/etc/passwd").ok).toBe(false);
    expect(resolveSafeRepoPath(repoRoot, ".env").ok).toBe(false);
  });
});

describe("buildLineDiff", () => {
  it("handles create, delete, unchanged, and edit diffs", () => {
    expect(buildLineDiff(null, "a\nb")).toBe("+ a\n+ b");
    expect(buildLineDiff("a\nb", null)).toBe("- a\n- b");
    expect(buildLineDiff("same", "same")).toBe("(no changes)");
    expect(buildLineDiff("one\ntwo", "one\nthree")).toContain("- two\n+ three");
  });
});
