import vm from "node:vm";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { TeamStore } from "../src/store/db.js";
import { createUiServer, type UiServerDeps } from "../src/ui/server.js";

describe("Studio HTTP API: patches, revert, workspace switcher & safe file editor", () => {
  it("requires human approval before applying patches and blocks cross-origin requests", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-http-"));
    let approvalGranted = false;
    let runStatus = "awaiting_approval";
    let currentSquad: string | null = "engineering";
    const qaResults: unknown[] = [];

    const patchHandoff = {
      squad: "engineering",
      patches: [
        {
          path: "src/generated.ts",
          action: "create" as const,
          reason: "สร้างไฟล์ผ่าน HTTP API",
          content: "export const ok = true;\n",
        },
      ],
    };

    const mockStore = {
      getRun: () => ({
        status: runStatus,
        current_squad: currentSquad,
        mode: "manual",
        preset: "review"
      }),
      getApprovedApprovalStepId: () => approvalGranted ? 1 : null,
      getStepHandoff: () => approvalGranted ? patchHandoff : null,
      updateRun: (_id: string, status: string, squad: string | null) => {
        runStatus = status;
        currentSquad = squad;
      },
      recordQaResult: (_id: string, result: unknown) => {
        qaResults.push(result);
        return qaResults.length;
      },
      getRunDetail: (runId: string) =>
        runId === "run_patch_http"
          ? {
              steps: [{ handoff: patchHandoff }],
            }
          : null,
      decideApproval: (_id: string, decision: string) => {
        if (!approvalGranted && decision === "approved" && runStatus === "awaiting_approval") {
          approvalGranted = true;
          runStatus = "approved";
          return true;
        }
        return false;
      },
    } as unknown as TeamStore;

    const fakeEngine = {
      getNextSquadInPreset: () => "qa",
      packCurrentStep: () =>
        path.join(tmpDir, ".ai-team", "runs", "run_patch_http", "pack-qa.md"),
      runAutomatic: async () => undefined,
    };

    const deps = {
      engine: fakeEngine,
      squads: {
        presets: { review: ["orchestrator", "engineering", "qa"] },
        security: { denyPatterns: [] }
      },
      models: {},
      verifyRunner: async (
        _repo: string,
        action: "typecheck" | "test" | "build"
      ) => ({
        ok: true,
        action,
        command: `npm run ${action}`,
        exitCode: 0,
        timedOut: false,
        durationMs: 1,
        output: `${action} passed`,
      }),
      adapterFactory: () => ({})
    } as unknown as UiServerDeps;

    const server = createUiServer(mockStore, tmpDir, deps);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const getRes = await fetch(`${base}/api/runs/run_patch_http/patches`);
      expect(getRes.status).toBe(200);
      const previewJson = (await getRes.json()) as {
        count: number;
        ok: boolean;
        backup: { available: boolean };
        items: Array<{ diff: string }>;
      };
      expect(previewJson.count).toBe(1);
      expect(previewJson.ok).toBe(true);
      expect(previewJson.backup.available).toBe(false);
      expect(previewJson.items[0]?.diff).toContain("+ export const ok = true;");

      const csrfRes = await fetch(`${base}/api/runs/run_patch_http/apply-patches`, {
        method: "POST",
        headers: { Origin: "https://evil.example" },
      });
      expect(csrfRes.status).toBe(403);
      expect(fs.existsSync(path.join(tmpDir, "src", "generated.ts"))).toBe(false);

      const unapprovedRes = await fetch(
        `${base}/api/runs/run_patch_http/apply-patches`,
        {
          method: "POST",
          headers: { Origin: base },
        }
      );

      expect(unapprovedRes.status).toBe(409);
      expect(
        fs.existsSync(path.join(tmpDir, "src", "generated.ts"))
      ).toBe(false);

      const approveRes = await fetch(
        `${base}/api/runs/run_patch_http/approve`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: base,
          },
          body: JSON.stringify({
            decision: "approved",
            note: "Reviewed patch"
          }),
        }
      );

      expect(approveRes.status).toBe(200);

      const applyRes = await fetch(`${base}/api/runs/run_patch_http/apply-patches`, {
        method: "POST",
        headers: { Origin: base },
      });
      expect(applyRes.status).toBe(200);
      const applyJson = (await applyRes.json()) as {
        ok: boolean;
        appliedCount: number;
        canRevert: boolean;
        nextSquad: string;
        nextPackPath: string | null;
      };
      expect(applyJson.ok).toBe(true);
      expect(applyJson.appliedCount).toBe(1);
      expect(applyJson.canRevert).toBe(true);
      expect(applyJson.nextSquad).toBe("qa");
      expect(applyJson.nextPackPath).toContain("pack-qa.md");
      expect(qaResults.map((item) => (item as { action: string }).action))
        .toEqual(["typecheck", "test", "build"]);
      expect(runStatus).toBe("running");
      expect(currentSquad).toBe("qa");

      const duplicateApply = await fetch(
        `${base}/api/runs/run_patch_http/apply-patches`,
        {
          method: "POST",
          headers: { Origin: base },
        }
      );
      expect(duplicateApply.status).toBe(409);
      expect(fs.readFileSync(path.join(tmpDir, "src", "generated.ts"), "utf8")).toBe("export const ok = true;\n");

      const afterApplyPatches = await fetch(`${base}/api/runs/run_patch_http/patches`);
      const afterApplyJson = (await afterApplyPatches.json()) as { backup: { available: boolean; fileCount: number } };
      expect(afterApplyJson.backup.available).toBe(true);
      expect(afterApplyJson.backup.fileCount).toBe(1);

      const revertCsrf = await fetch(`${base}/api/runs/run_patch_http/revert-patches`, {
        method: "POST",
        headers: { Origin: "https://evil.example" },
      });
      expect(revertCsrf.status).toBe(403);

      const revertRes = await fetch(`${base}/api/runs/run_patch_http/revert-patches`, {
        method: "POST",
        headers: { Origin: base },
      });
      expect(revertRes.status).toBe(200);
      const revertJson = (await revertRes.json()) as { ok: boolean; revertedCount: number };
      expect(revertJson.ok).toBe(true);
      expect(revertJson.revertedCount).toBe(1);
      expect(fs.existsSync(path.join(tmpDir, "src", "generated.ts"))).toBe(false);

      const revertAgain = await fetch(`${base}/api/runs/run_patch_http/revert-patches`, {
        method: "POST",
        headers: { Origin: base },
      });
      expect(revertAgain.status).toBe(409);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });


  it("rolls back applied patches after autonomous QA failure", async () => {
    async function scenario(denyRollback: boolean): Promise<void> {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-qa-"));
      const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-qa-switch-"));

      let runStatus = "approved";
      let currentSquad: string | null = "engineering";
      const calls: string[] = [];
      const qaResults: Array<{
        action: string;
        ok: boolean;
        timedOut: boolean;
        output: string;
      }> = [];

      const security = { denyPatterns: [] as string[] };
      const patchHandoff = {
        squad: "engineering",
        patches: [{
          path: "src/generated.ts",
          action: "create" as const,
          reason: "QA rollback test",
          content: "export const value = true;\n",
        }],
      };

      let releaseQa: () => void = () => {};
      let markQaStarted: () => void = () => {};
      const qaGate = new Promise<void>((resolve) => { releaseQa = resolve; });
      const qaStarted = new Promise<void>((resolve) => { markQaStarted = resolve; });

      const mockStore = {
        getRun: () => ({
          status: runStatus,
          current_squad: currentSquad,
          mode: "manual",
          preset: "review",
          target_repo: tmpDir,
        }),
        getApprovedApprovalStepId: () => 1,
        getStepHandoff: () => patchHandoff,
        updateRun: (_id: string, status: string, squad: string | null) => {
          runStatus = status;
          currentSquad = squad;
        },
        recordQaResult: (_id: string, result: {
          action: string;
          ok: boolean;
          timedOut: boolean;
          output: string;
        }) => {
          qaResults.push(result);
          return qaResults.length;
        },
        getQaResults: () => qaResults,
      } as unknown as TeamStore;

      const fakeEngine = {
        getNextSquadInPreset: () => "qa",
        packCurrentStep: () => path.join(tmpDir, ".ai-team", "pack-qa.md"),
        runAutomatic: async () => undefined,
      };

      const deps = {
        engine: fakeEngine,
        squads: {
          presets: { review: ["orchestrator", "engineering", "qa"] },
          security,
        },
        models: {},
        adapterFactory: () => ({}),
        verifyRunner: async (
          _repo: string,
          action: "typecheck" | "test" | "build"
        ) => {
          calls.push(action);

          if (action === "typecheck" && !denyRollback) {
            markQaStarted();
            await qaGate;
            return {
              ok: true, action, command: `npm run ${action}`,
              exitCode: 0, timedOut: false, durationMs: 1, output: "passed",
            };
          }

          if (action === "typecheck") {
            return {
              ok: true, action, command: `npm run ${action}`,
              exitCode: 0, timedOut: false, durationMs: 1, output: "passed",
            };
          }

          if (action === "test") {
            if (denyRollback) security.denyPatterns.push("src/generated.ts");
            return {
              ok: false, action, command: `npm run ${action}`,
              exitCode: 1, timedOut: false, durationMs: 2, output: "test failed",
            };
          }

          return {
            ok: true, action, command: `npm run ${action}`,
            exitCode: 0, timedOut: false, durationMs: 1, output: "passed",
          };
        },
      } as unknown as UiServerDeps;

      const server = createUiServer(mockStore, tmpDir, deps);
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

      try {
        const port = (server.address() as AddressInfo).port;
        const base = `http://127.0.0.1:${port}`;

        const applyPromise = fetch(`${base}/api/runs/run_qa_failure/apply-patches`, {
          method: "POST",
          headers: { Origin: base },
        });

        if (!denyRollback) {
          await qaStarted;

          const verifyBusy = await fetch(`${base}/api/verify`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: base,
            },
            body: JSON.stringify({ action: "test" }),
          });
          expect(verifyBusy.status).toBe(409);

          const switchBusy = await fetch(`${base}/api/project`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Origin: base,
            },
            body: JSON.stringify({ path: tmpB }),
          });
          expect(switchBusy.status).toBe(409);

          releaseQa();
        }

        const applyRes = await applyPromise;
        const payload = await applyRes.json() as {
          failedAction: string;
          rollbackOk: boolean;
          rollbackStatus: string;
          qaResults: unknown[];
        };

        expect(calls).toEqual(["typecheck", "test"]);
        expect(payload.failedAction).toBe("test");
        expect(payload.qaResults).toHaveLength(2);
        expect(qaResults).toHaveLength(2);

        if (denyRollback) {
          expect(applyRes.status).toBe(500);
          expect(payload.rollbackOk).toBe(false);
          expect(payload.rollbackStatus).toBe("rollback_failed");
          expect(runStatus).toBe("rollback_failed");
          expect(fs.existsSync(path.join(tmpDir, "src", "generated.ts"))).toBe(true);
        } else {
          expect(applyRes.status).toBe(409);
          expect(payload.rollbackOk).toBe(true);
          expect(payload.rollbackStatus).toBe("verified");
          expect(runStatus).toBe("blocked");
          expect(currentSquad).toBe("engineering");
          expect(fs.existsSync(path.join(tmpDir, "src", "generated.ts"))).toBe(false);

          const resumeRes = await fetch(
            `${base}/api/runs/run_qa_failure/resume`,
            {
              method: "POST",
              headers: { Origin: base },
            }
          );
          expect(resumeRes.status).toBe(409);
        }
      } finally {
        releaseQa();
        await new Promise<void>((resolve) => server.close(() => resolve()));
        fs.rmSync(tmpDir, { recursive: true, force: true });
        fs.rmSync(tmpB, { recursive: true, force: true });
      }
    }

    await scenario(false);
    await scenario(true);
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


  it("holds the shared operation lock during an initial free-mode agent run", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-free-lock-"));
    const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-free-switch-"));

    let markStarted!: () => void;
    let releaseRun!: () => void;

    const started = new Promise<void>((resolve) => {
      markStarted = resolve;
    });

    const runGate = new Promise<void>((resolve) => {
      releaseRun = resolve;
    });

    const mockStore = {
      createRun: () => ({
        id: "run_initial_lock",
        target_repo: tmpDir,
        goal: "Lock test",
        mode: "free",
        preset: "review",
        focus_files: "[]",
        status: "running",
        current_squad: "orchestrator",
      }),
      updateRun: () => undefined,
      getRun: () => ({
        status: "running",
        current_squad: "orchestrator",
      }),
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const fakeEngine = {
      runAutomatic: async () => {
        markStarted();
        await runGate;
      },
    };

    const deps = {
      engine: fakeEngine,
      squads: {
        presets: { review: ["orchestrator"] },
        security: { denyPatterns: [] },
      },
      models: {},
      adapterFactory: () => ({}),
      verifyRunner: async (
        _repo: string,
        action: "typecheck" | "test" | "build"
      ) => ({
        ok: true,
        action,
        command: `npm run ${action}`,
        exitCode: 0,
        timedOut: false,
        durationMs: 1,
        output: "passed",
      }),
    } as unknown as UiServerDeps;

    const server = createUiServer(mockStore, tmpDir, deps);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve)
    );

    try {
      const port = (server.address() as AddressInfo).port;
      const base = `http://127.0.0.1:${port}`;

      const startRes = await fetch(`${base}/api/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({
          goal: "Lock test",
          preset: "review",
          mode: "free",
          focusFiles: [],
        }),
      });

      expect(startRes.status).toBe(202);
      await started;

      const secondRun = await fetch(`${base}/api/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({
          goal: "Second run",
          preset: "review",
          mode: "free",
          focusFiles: [],
        }),
      });
      expect(secondRun.status).toBe(409);

      const verifyBusy = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({ action: "test" }),
      });
      expect(verifyBusy.status).toBe(409);

      const switchBusy = await fetch(`${base}/api/project`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({ path: tmpB }),
      });
      expect(switchBusy.status).toBe(409);

      releaseRun();
      await new Promise((resolve) => setTimeout(resolve, 30));

      const verifyAfter = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({ action: "test" }),
      });
      expect(verifyAfter.status).toBe(200);
    } finally {
      releaseRun();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.rmSync(tmpB, { recursive: true, force: true });
    }
  });

  it("lists allowlisted verify scripts and executes POST /api/verify with CSRF and schema guards", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-verify-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        name: "verify-http",
        scripts: {
          test: "node -e \"console.log('VERIFY_HTTP_OK')\"",
        },
      }),
      "utf8"
    );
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

      const scriptsRes = await fetch(`${base}/api/verify/scripts`);
      expect(scriptsRes.status).toBe(200);
      const scriptsJson = (await scriptsRes.json()) as { scripts: string[] };
      expect(scriptsJson.scripts).toEqual(["test"]);

      const badAction = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ action: "rm -rf" }),
      });
      expect(badAction.status).toBe(400);

      const csrfRes = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ action: "test" }),
      });
      expect(csrfRes.status).toBe(403);

      const okRes = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ action: "test" }),
      });
      expect(okRes.status).toBe(200);
      const okJson = (await okRes.json()) as { ok: boolean; output: string };
      expect(okJson.ok).toBe(true);
      expect(okJson.output).toContain("VERIFY_HTTP_OK");
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("serves Carbon & Alabaster Studio HTML with Select-to-Edit (Cmd+L), Verify Drawer, and Revert hooks", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-html-"));
    const mockStore = {
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const res = await fetch(`http://127.0.0.1:${port}/`);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain("#09090b");
      expect(html).toContain("#6366f1");
      expect(html).not.toContain("#2c001e");
      expect(html).not.toContain("#e95420");
      expect(html).toContain("sendSelectionBtn");
      expect(html).toContain("captureEditorSelection");
      expect(html).toContain("verifyDrawer");
      expect(html).toContain("revert-patches");
      expect(html).toContain("inlineEditBar");
      expect(html).toContain("code-highlight");
      expect(html).toContain("highlightCode");
      expect(html).toContain("openInlineEdit");
      const m = html.match(/<script>([\s\S]*)<\/script>/);
      expect(m?.[1]).toBeTruthy();
      expect(() => new vm.Script(m![1]!)).not.toThrow();
      expect(m![1]!).not.toMatch(/let selectedFiles = \[\];\s*activeSelection = null;\s*let activeSelection/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("blocks concurrent POST /api/verify with 409 and returns 413 for bodies exceeding readBody maxBytes", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-hardening-"));
    const tmpB = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-lock-target-"));
    fs.writeFileSync(
      path.join(tmpDir, "package.json"),
      JSON.stringify({
        name: "hardening-test",
        scripts: {
          test: "node -e \"setTimeout(() => console.log('DONE_SLOW'), 350)\"",
        },
      }),
      "utf8"
    );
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

      const firstPromise = fetch(`${base}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ action: "test" }),
      });
      await new Promise((r) => setTimeout(r, 40));
      const secondRes = await fetch(`${base}/api/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ action: "test" }),
      });
      expect(secondRes.status).toBe(409);

      const applyDuringVerify = await fetch(
        `${base}/api/runs/lock-test/apply-patches`,
        {
          method: "POST",
          headers: { Origin: base },
        }
      );
      expect(applyDuringVerify.status).toBe(409);

      const revertDuringVerify = await fetch(
        `${base}/api/runs/lock-test/revert-patches`,
        {
          method: "POST",
          headers: { Origin: base },
        }
      );
      expect(revertDuringVerify.status).toBe(409);

      const switchDuringVerify = await fetch(`${base}/api/project`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: base,
        },
        body: JSON.stringify({ path: tmpB }),
      });
      expect(switchDuringVerify.status).toBe(409);

      const projectsDuringVerify = await fetch(`${base}/api/projects`);
      const projectsJson = await projectsDuringVerify.json() as {
        current: { path: string };
      };
      expect(projectsJson.current.path).toBe(tmpDir);

      const firstRes = await firstPromise;
      expect(firstRes.status).toBe(200);

      const hugeRes = await fetch(`${base}/api/file`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "src/huge.txt", content: "x".repeat(300_000) }),
      });
      expect(hugeRes.status).toBe(413);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
      fs.rmSync(tmpB, { recursive: true, force: true });
    }
  });

  it("highlights TypeScript/JSON safely and escapes XSS tags in studio client script", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-hl-"));
    const mockStore = {
      listRuns: () => [],
      getRunDetail: () => null,
      decideApproval: () => false,
    } as unknown as TeamStore;

    const server = createUiServer(mockStore, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
      const m = html.match(/<script>([\s\S]*)<\/script>/);
      expect(m?.[1]).toBeTruthy();

      const stubEl = () => ({
        style: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        addEventListener() {},
        querySelectorAll: () => [],
        querySelector: () => null,
        focus() {},
        select() {},
        innerHTML: "",
        textContent: "",
        value: "",
      });
      const sandbox: Record<string, unknown> = {
        document: {
          getElementById: () => stubEl(),
          querySelectorAll: () => [],
          addEventListener() {},
          body: { classList: { toggle() {} } },
        },
        window: { confirm: () => true },
        fetch: async () => ({ ok: false, json: async () => ({}) }),
        setTimeout: () => 0,
        clearTimeout() {},
      };
      vm.runInNewContext(m![1]! + "\nthis.__highlightCode = highlightCode;", sandbox);
      const hl = sandbox.__highlightCode as (code: string, path: string) => string;

      const tsOut = hl('const x = "<script>alert(1)</script>";', "app.ts");
      expect(tsOut).toContain('class="tok-kw"');
      expect(tsOut).toContain('class="tok-str"');
      expect(tsOut).toContain("&lt;script&gt;");
      expect(tsOut).not.toContain("<script>");

      const jsonOut = hl('{"ok": true, "n": 42}', "data.json");
      expect(jsonOut).toContain('class="tok-fn"');
      expect(jsonOut).toContain('class="tok-num"');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
  it("supports File Explorer CRUD (POST/PATCH/DELETE /api/file) with CSRF, duplicate, and denylist guards", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-crud-"));
    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const createRes = await fetch(`${base}/api/file`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "src/helper.ts", content: "export const n = 1;\n" }),
      });
      expect(createRes.status).toBe(201);
      expect(fs.existsSync(path.join(tmpDir, "src/helper.ts"))).toBe(true);

      const dupRes = await fetch(`${base}/api/file`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: "src/helper.ts", content: "" }),
      });
      expect(dupRes.status).toBe(409);

      const denyCreate = await fetch(`${base}/api/file`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ path: ".env.local", content: "SECRET=1" }),
      });
      expect(denyCreate.status).toBe(403);

      const csrfRename = await fetch(`${base}/api/file`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ fromPath: "src/helper.ts", toPath: "src/renamed.ts" }),
      });
      expect(csrfRename.status).toBe(403);

      const renameRes = await fetch(`${base}/api/file`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ fromPath: "src/helper.ts", toPath: "src/renamed.ts" }),
      });
      expect(renameRes.status).toBe(200);
      expect(fs.existsSync(path.join(tmpDir, "src/helper.ts"))).toBe(false);
      expect(fs.existsSync(path.join(tmpDir, "src/renamed.ts"))).toBe(true);

      const csrfDel = await fetch(`${base}/api/file?path=src/renamed.ts`, {
        method: "DELETE",
        headers: { Origin: "https://evil.example" },
      });
      expect(csrfDel.status).toBe(403);

      const delRes = await fetch(`${base}/api/file?path=src/renamed.ts`, {
        method: "DELETE",
        headers: { Origin: base },
      });
      expect(delRes.status).toBe(200);
      expect(fs.existsSync(path.join(tmpDir, "src/renamed.ts"))).toBe(false);

      const delMissing = await fetch(`${base}/api/file?path=src/renamed.ts`, {
        method: "DELETE",
        headers: { Origin: base },
      });
      expect(delMissing.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("serves GET /api/workspace/status with git branch and Phase C2 UI hooks (resizers, status bar, CRUD)", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-status-"));
    fs.mkdirSync(path.join(tmpDir, ".git"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, ".git", "HEAD"), "ref: refs/heads/feat/phase-c2\n", "utf8");
    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const statusRes = await fetch(`${base}/api/workspace/status`);
      expect(statusRes.status).toBe(200);
      const statusData = (await statusRes.json()) as { branch: string | null };
      expect(statusData.branch).toBe("feat/phase-c2");

      const htmlRes = await fetch(`${base}/`);
      const html = await htmlRes.text();
      expect(html).toContain('id="leftResizer"');
      expect(html).toContain('id="rightResizer"');
      expect(html).toContain('id="statusBar"');
      expect(html).toContain('id="sbBranch"');
      expect(html).toContain('id="sbCursor"');
      expect(html).toContain('id="newFileBtn"');

      const m = html.match(/<script>([\s\S]*)<\/script>/);
      expect(m?.[1]).toBeTruthy();
      expect(() => new vm.Script(m![1]!)).not.toThrow();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
  it("searches project files via GET /api/search while skipping .env, node_modules, and binary files", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-search-"));
    fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, "node_modules", "pkg"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "src", "app.ts"), "const greeting = 'hello-phase-c3';\nexport default greeting;\n", "utf8");
    fs.writeFileSync(path.join(tmpDir, ".env"), "SECRET=hello-phase-c3\n", "utf8");
    fs.writeFileSync(path.join(tmpDir, "node_modules", "pkg", "index.js"), "hello-phase-c3", "utf8");
    fs.writeFileSync(path.join(tmpDir, "src", "bin.dat"), Buffer.from([0x00, 0x01, ...Buffer.from("hello-phase-c3")]));

    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const badRes = await fetch(`${base}/api/search?q=`);
      expect(badRes.status).toBe(400);

      const res = await fetch(`${base}/api/search?q=hello-phase-c3`);
      expect(res.status).toBe(200);
      const data = (await res.json()) as { totalMatches: number; matches: Array<{ path: string; line: number }> };
      expect(data.totalMatches).toBe(1);
      expect(data.matches[0]?.path).toBe("src/app.ts");
      expect(data.matches[0]?.line).toBe(1);

      const csRes = await fetch(`${base}/api/search?q=HELLO-PHASE-C3&case=1`);
      expect(csRes.status).toBe(200);
      const csData = (await csRes.json()) as { totalMatches: number };
      expect(csData.totalMatches).toBe(0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("renders Phase C3 Global Search (Cmd+Shift+F) and @ Mention Autocomplete hooks with valid client JS", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-c3-ui-"));
    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const htmlRes = await fetch(`${base}/`);
      const html = await htmlRes.text();
      expect(html).toContain('id="globalSearchInput"');
      expect(html).toContain('id="globalSearchResults"');
      expect(html).toContain('id="mentionMenu"');
      expect(html).toContain('data-exp-tab="search"');

      const m = html.match(/<script>([\s\S]*)<\/script>/);
      expect(m?.[1]).toBeTruthy();
      expect(() => new vm.Script(m![1]!)).not.toThrow();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
  it("serves Git status, per-file diff, and safe commit via /api/git/* with CSRF and denylist guards", async () => {
    const { execFileSync } = await import("node:child_process");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-git-"));
    execFileSync("git", ["init"], { cwd: tmpDir });
    execFileSync("git", ["config", "user.name", "Test Bot"], { cwd: tmpDir });
    execFileSync("git", ["config", "user.email", "test@example.com"], { cwd: tmpDir });
    fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, "src", "demo.ts"), "export const v = 1;\n", "utf8");
    execFileSync("git", ["add", "src/demo.ts"], { cwd: tmpDir });
    execFileSync("git", ["commit", "-m", "initial"], { cwd: tmpDir });

    fs.writeFileSync(path.join(tmpDir, "src", "demo.ts"), "export const v = 2;\n", "utf8");
    fs.writeFileSync(path.join(tmpDir, ".env"), "SECRET=topsecret\n", "utf8");

    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const stRes = await fetch(`${base}/api/git/status`);
      expect(stRes.status).toBe(200);
      const stData = (await stRes.json()) as { isRepo: boolean; files: Array<{ path: string; status: string }> };
      expect(stData.isRepo).toBe(true);
      expect(stData.files.some((f) => f.path === "src/demo.ts")).toBe(true);
      expect(stData.files.some((f) => f.path === ".env")).toBe(false);

      const diffRes = await fetch(`${base}/api/git/diff?path=src/demo.ts`);
      expect(diffRes.status).toBe(200);
      const diffData = (await diffRes.json()) as { diff: string };
      expect(diffData.diff).toContain("+export const v = 2;");

      const denyDiff = await fetch(`${base}/api/git/diff?path=.env`);
      expect(denyDiff.status).toBe(403);

      const csrfCommit = await fetch(`${base}/api/git/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ message: "feat: bump v" }),
      });
      expect(csrfCommit.status).toBe(403);

      const commitRes = await fetch(`${base}/api/git/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ message: "feat: bump v" }),
      });
      expect(commitRes.status).toBe(200);
      const commitData = (await commitRes.json()) as { ok: boolean; commitHash: string };
      expect(commitData.ok).toBe(true);
      expect(commitData.commitHash.length).toBeGreaterThan(3);

      const stAfter = await fetch(`${base}/api/git/status`);
      const stAfterData = (await stAfter.json()) as { files: Array<{ path: string }> };
      expect(stAfterData.files.some((f) => f.path === "src/demo.ts")).toBe(false);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("renders Phase C4 Source Control (Git Panel) UI hooks with valid client JS", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-team-c4-ui-"));
    const store = {} as unknown as TeamStore;
    const server = createUiServer(store, tmpDir);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address();
    if (!addr || typeof addr === "string") throw new Error("Failed to bind");
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      const htmlRes = await fetch(`${base}/`);
      const html = await htmlRes.text();
      expect(html).toContain('data-exp-tab="git"');
      expect(html).toContain('id="gitPane"');
      expect(html).toContain('id="gitCommitMsg"');
      expect(html).toContain('id="gitCommitBtn"');
      expect(html).toContain('id="gitFileList"');

      const m = html.match(/<script>([\s\S]*)<\/script>/);
      expect(m?.[1]).toBeTruthy();
      expect(() => new vm.Script(m![1]!)).not.toThrow();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
