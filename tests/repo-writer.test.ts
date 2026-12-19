import fs from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseHandoffJson } from "../src/contracts/handoff.js";
import { applyPatches, previewPatches } from "../src/adapters/repo-writer.js";
import { createUiServer } from "../src/ui/server.js";
import type { TeamStore } from "../src/store/db.js";

describe("Phase 3A: CodePatch contract, safe repo-writer & HTTP API", () => {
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

  it("serves GET /patches, blocks cross-origin POST /apply-patches (403), and applies from localhost", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-http-"));
    const mockStore = {
      getRunDetail: (runId: string) =>
        runId === "run_patch_http"
          ? {
              steps: [
                {
                  handoff: {
                    patches: [
                      {
                        path: "src/generated.ts",
                        action: "create",
                        reason: "สร้างไฟล์ผ่าน HTTP API",
                        content: "export const ok = true;\n",
                      },
                    ],
                  },
                },
              ],
            }
          : null,
      decideApproval: () => true,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const getRes = await fetch(`${base}/api/runs/run_patch_http/patches`);
      expect(getRes.status).toBe(200);
      const previewJson = (await getRes.json()) as { count: number; ok: boolean; items: Array<{ diff: string }> };
      expect(previewJson.count).toBe(1);
      expect(previewJson.ok).toBe(true);
      expect(previewJson.items[0]?.diff).toContain("+ export const ok = true;");

      const csrfRes = await fetch(`${base}/api/runs/run_patch_http/apply-patches`, {
        method: "POST",
        headers: { Origin: "https://evil.example" },
      });
      expect(csrfRes.status).toBe(403);
      expect(fs.existsSync(path.join(tmpDir, "src", "generated.ts"))).toBe(false);

      const applyRes = await fetch(`${base}/api/runs/run_patch_http/apply-patches`, {
        method: "POST",
        headers: { Origin: base },
      });
      expect(applyRes.status).toBe(200);
      const applyJson = (await applyRes.json()) as { ok: boolean; appliedCount: number };
      expect(applyJson.ok).toBe(true);
      expect(applyJson.appliedCount).toBe(1);
      expect(fs.readFileSync(path.join(tmpDir, "src", "generated.ts"), "utf8")).toBe("export const ok = true;\n");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("lists projects, blocks paths outside home/tmp, and switches active project cleanly", async () => {
    const tmpA = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-projA-"));
    const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-projB-"));
    const mockStore = {
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpA);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const listRes = await fetch(`${base}/api/projects`);
      expect(listRes.status).toBe(200);
      const listJson = (await listRes.json()) as { current: { path: string } };
      expect(listJson.current.path).toBe(tmpA);

      const badRes = await fetch(`${base}/api/project`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "/etc" }),
      });
      expect(badRes.status).toBe(400);

      const swRes = await fetch(`${base}/api/project`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: tmpB }),
      });
      expect(swRes.status).toBe(200);
      const swJson = (await swRes.json()) as { ok: boolean; current: { path: string } };
      expect(swJson.ok).toBe(true);
      expect(swJson.current.path).toBe(fs.realpathSync(tmpB));
      expect(fs.existsSync(path.join(tmpB, ".ai-team", "team.db"))).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpA, { recursive: true, force: true });
      fs.rmSync(tmpB, { recursive: true, force: true });
    }
  });

  it("reads and saves safe files via GET/PUT /api/file while blocking .env and CSRF", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-fileapi-"));
    fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "src", "hello.ts"), "export const v = 1;\n", "utf8");
    const mockStore = {
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const getOk = await fetch(`${base}/api/file?path=src/hello.ts`);
      expect(getOk.status).toBe(200);
      const fileJson = (await getOk.json()) as { content: string };
      expect(fileJson.content).toContain("v = 1");

      const getEnv = await fetch(`${base}/api/file?path=.env`);
      expect(getEnv.status).toBe(403);

      const putCsrf = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ path: "src/hello.ts", content: "hacked" }),
      });
      expect(putCsrf.status).toBe(403);

      const putOk = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "src/hello.ts", content: "export const v = 2;\n" }),
      });
      expect(putOk.status).toBe(200);
      expect(fs.readFileSync(path.join(tmpDir, "src", "hello.ts"), "utf8")).toBe("export const v = 2;\n");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects binary files with 415 on GET /api/file and oversized payloads with 413 on PUT /api/file", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-bin-"));
    fs.mkdirSync(path.join(tmpDir, "assets"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "assets", "icon.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]));
    const mockStore = {
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const binRes = await fetch(`${base}/api/file?path=assets/icon.png`);
      expect(binRes.status).toBe(415);

      const bigRes = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "assets/huge.txt", content: "a".repeat(270_000) }),
      });
      expect(bigRes.status).toBe(413);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
