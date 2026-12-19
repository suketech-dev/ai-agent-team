import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { getPatchBackupSummary, revertPatches, savePatchBackup } from "../src/adapters/patch-backup.js";
import { isBinaryBuffer, resolveSafeRepoPath } from "../src/adapters/path-guard.js";
import { applyPatches, previewPatches } from "../src/adapters/repo-writer.js";

import { parseHandoffJson } from "../src/contracts/handoff.js";

describe("CodePatch contract, path-guard, patch-backup & safe repo-writer", () => {
  it("accepts valid Handoff JSON with optional patches[]", () => {
    const payload = JSON.stringify({
      schemaVersion: "1",
      taskId: "run_test_3a",
      squad: "engineering",
      status: "awaiting_approval",
      summary: "เสนอแก้ไขฟังก์ชันคำนวณราคา",
      artifacts: [{ path: "src/math.ts", kind: "patch_plan" }],
      assumptions: [],
      blockers: [],
      nextSquad: "human",
      patches: [
        {
          path: "src/math.ts",
          action: "update",
          reason: "แก้ไขสูตรบวกเลข",
          searchBlock: "return a - b;",
          replaceBlock: "return a + b;",
        },
      ],
    });
    const parsed = parseHandoffJson(payload);
    expect(parsed.patches).toHaveLength(1);
    expect(parsed.patches?.[0]?.path).toBe("src/math.ts");
  });

  it("previews and applies create, update, and delete patches safely", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-writer-"));
    try {
      fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, "src", "app.ts"), "export const x = 1;\nexport const y = 2;\n", "utf8");
      fs.writeFileSync(path.join(tmpDir, "src", "old.ts"), "export const legacy = true;\n", "utf8");

      const patches = [
        {
          path: "src/new-util.ts",
          action: "create" as const,
          reason: "สร้าง helper ใหม่",
          content: "export const hello = () => 'thai';\n",
        },
        {
          path: "src/app.ts",
          action: "update" as const,
          reason: "อัปเดตค่า x",
          searchBlock: "export const x = 1;",
          replaceBlock: "export const x = 42;",
        },
        {
          path: "src/old.ts",
          action: "delete" as const,
          reason: "ลบไฟล์เก่าที่ไม่ใช้แล้ว",
        },
      ];

      const preview = previewPatches(tmpDir, patches);
      expect(preview.ok).toBe(true);
      expect(preview.items[1]?.diff).toContain("- export const x = 1;");
      expect(preview.items[1]?.diff).toContain("+ export const x = 42;");

      const applied = applyPatches(tmpDir, patches);
      expect(applied.ok).toBe(true);
      expect(applied.appliedCount).toBe(3);
      expect(fs.readFileSync(path.join(tmpDir, "src", "app.ts"), "utf8")).toContain("x = 42");
      expect(fs.existsSync(path.join(tmpDir, "src", "new-util.ts"))).toBe(true);
      expect(fs.existsSync(path.join(tmpDir, "src", "old.ts"))).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("blocks secrets, .git, and path traversal, and aborts all-or-nothing on bad searchBlock", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-sec-"));
    try {
      fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, "src", "safe.ts"), "const a = 1;\n", "utf8");

      const blocked = previewPatches(tmpDir, [
        { path: ".env", action: "create", reason: "test", content: "SECRET=1" },
        { path: ".git/config", action: "update", reason: "test", content: "bad" },
        { path: "../escape.txt", action: "create", reason: "test", content: "bad" },
      ]);
      expect(blocked.ok).toBe(false);
      expect(blocked.items.every((item) => !item.ok)).toBe(true);

      const atomicFail = applyPatches(tmpDir, [
        { path: "src/created-should-not-exist.ts", action: "create", reason: "ok", content: "ok" },
        {
          path: "src/safe.ts",
          action: "update",
          reason: "bad search",
          searchBlock: "NOT_FOUND_TEXT",
          replaceBlock: "NEW",
        },
      ]);
      expect(atomicFail.ok).toBe(false);
      expect(fs.existsSync(path.join(tmpDir, "src", "created-should-not-exist.ts"))).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("enforces maxWriteBytes, maxPatches, and normalizes CRLF searchBlock matching", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-limits-"));
    try {
      fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, "src", "win.ts"), "const a = 1;\r\nconst b = 2;\r\n", "utf8");

      const crlfApply = applyPatches(tmpDir, [
        {
          path: "src/win.ts",
          action: "update",
          reason: "ทดสอบ CRLF",
          searchBlock: "const a = 1;\nconst b = 2;",
          replaceBlock: "const a = 10;\nconst b = 20;",
        },
      ]);
      expect(crlfApply.ok).toBe(true);
      expect(fs.readFileSync(path.join(tmpDir, "src", "win.ts"), "utf8")).toBe("const a = 10;\r\nconst b = 20;\r\n");

      const tooLarge = previewPatches(
        tmpDir,
        [{ path: "src/big.ts", action: "create", reason: "big", content: "x".repeat(200) }],
        { maxWriteBytes: 100 }
      );
      expect(tooLarge.ok).toBe(false);
      expect(tooLarge.items[0]?.error).toContain("maxWriteBytes");

      const tooMany = previewPatches(
        tmpDir,
        [
          { path: "src/a.ts", action: "create", reason: "1", content: "1" },
          { path: "src/b.ts", action: "create", reason: "2", content: "2" },
        ],
        { maxPatches: 1 }
      );
      expect(tooMany.ok).toBe(false);
      expect(tooMany.items[0]?.error).toContain("Too many patches");
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("detects binary buffers and blocks symlink escapes via path-guard", () => {
    expect(isBinaryBuffer(Buffer.from("hello thai สวัสดี\n", "utf8"))).toBe(false);
    expect(isBinaryBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBe(true);

    const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-guard-"));
    const tmpOutside = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-out-"));
    try {
      const outsideFile = path.join(tmpOutside, "secret.txt");
      fs.writeFileSync(outsideFile, "top-secret", "utf8");
      fs.symlinkSync(outsideFile, path.join(tmpRepo, "linked.txt"));

      const res = resolveSafeRepoPath(tmpRepo, "linked.txt");
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error).toContain("Symlink escape");
      }
    } finally {
      fs.rmSync(tmpRepo, { recursive: true, force: true });
      fs.rmSync(tmpOutside, { recursive: true, force: true });
    }
  });

  it("saves patch backups and cleanly reverts create, update, and delete patches once", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-revert-"));
    try {
      fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, "src", "edit.ts"), "export const v = 1;\n", "utf8");
      fs.writeFileSync(path.join(tmpDir, "src", "gone.ts"), "export const gone = true;\n", "utf8");

      const applied = applyPatches(tmpDir, [
        { path: "src/created.ts", action: "create", reason: "add", content: "export const c = 1;\n" },
        { path: "src/edit.ts", action: "update", reason: "mod", searchBlock: "v = 1", replaceBlock: "v = 99" },
        { path: "src/gone.ts", action: "delete", reason: "del" },
      ]);
      expect(applied.ok).toBe(true);

      savePatchBackup(tmpDir, "run_rev_1", applied.files);
      expect(getPatchBackupSummary(tmpDir, "run_rev_1").available).toBe(true);

      const reverted = revertPatches(tmpDir, "run_rev_1");
      expect(reverted.ok).toBe(true);
      expect(reverted.revertedCount).toBe(3);
      expect(fs.existsSync(path.join(tmpDir, "src", "created.ts"))).toBe(false);
      expect(fs.readFileSync(path.join(tmpDir, "src", "edit.ts"), "utf8")).toBe("export const v = 1;\n");
      expect(fs.readFileSync(path.join(tmpDir, "src", "gone.ts"), "utf8")).toBe("export const gone = true;\n");
      expect(getPatchBackupSummary(tmpDir, "run_rev_1").available).toBe(false);

      const second = revertPatches(tmpDir, "run_rev_1");
      expect(second.ok).toBe(false);
      expect(second.statusCode).toBe(409);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("compensates filesystem after partial revert failure", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-revert-fail-"));

    try {
      const first = path.join(tmpDir, "src", "first.ts");
      const second = path.join(tmpDir, "src", "second.ts");

      fs.mkdirSync(path.dirname(first), { recursive: true });
      fs.writeFileSync(first, "export const first = 1;\n", "utf8");
      fs.writeFileSync(second, "export const second = 1;\n", "utf8");

      const applied = applyPatches(tmpDir, [
        {
          path: "src/first.ts",
          action: "update",
          reason: "test",
          searchBlock: "first = 1",
          replaceBlock: "first = 99",
        },
        {
          path: "src/second.ts",
          action: "update",
          reason: "test",
          searchBlock: "second = 1",
          replaceBlock: "second = 99",
        },
      ]);

      expect(applied.ok).toBe(true);
      savePatchBackup(tmpDir, "run_revert_fail", applied.files);

      const originalRename = fs.renameSync.bind(fs);
      let injected = false;

      const renameSpy = vi.spyOn(fs, "renameSync").mockImplementation((oldPath, newPath) => {
        if (!injected && String(newPath) === first) {
          injected = true;
          throw new Error("Injected restore failure");
        }
        return originalRename(oldPath, newPath);
      });

      try {
        const result = revertPatches(tmpDir, "run_revert_fail");

        expect(injected).toBe(true);
        expect(result.ok).toBe(false);
        expect(result.error).toContain(
          "Pre-revert filesystem and metadata restored and verified."
        );

        expect(fs.readFileSync(first, "utf8")).toBe("export const first = 99;\n");
        expect(fs.readFileSync(second, "utf8")).toBe("export const second = 99;\n");

        const summary = getPatchBackupSummary(tmpDir, "run_revert_fail");
        expect(summary.available).toBe(true);
        expect(summary.revertedAt).toBe(null);
      } finally {
        renameSpy.mockRestore();
      }
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

});
