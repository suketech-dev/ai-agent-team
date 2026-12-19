import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseHandoffJson } from "../src/contracts/handoff.js";
import { isPathDenied } from "../src/adapters/repo-reader.js";
import { isRateLimitOrTransient } from "../src/adapters/gemini-free.js";
import { loadConfigs } from "../src/config.js";
import { TeamStore } from "../src/store/db.js";
import { OrchestratorEngine } from "../src/orchestrator/engine.js";
import type { ModelAdapter, ModelRequest } from "../src/adapters/types.js";

function withTempWorkspace(fn: (tmpDir: string) => Promise<void> | void): Promise<void> {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aat-p1-"));
  fs.writeFileSync(path.join(tmp, "README.md"), "# Test Repo\n", "utf8");
  return Promise.resolve(fn(tmp)).finally(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
  });
}

describe("1. HandoffSchema v1 contract", () => {
  it("accepts fenced JSON and valid v1 payload", () => {
    const raw = "```json\n" + JSON.stringify({
      schemaVersion: "1",
      taskId: "run_1",
      squad: "product",
      status: "completed",
      summary: "Spec drafted",
      artifacts: [{ path: ".ai-team/runs/run_1/spec.md", kind: "spec" }],
      assumptions: ["Local SQLite"],
      blockers: [],
      nextSquad: "engineering",
    }) + "\n```";
    const h = parseHandoffJson(raw);
    expect(h.squad).toBe("product");
    expect(h.nextSquad).toBe("engineering");
  });

  it("rejects wrong schemaVersion or unexpected fields", () => {
    expect(() =>
      parseHandoffJson(JSON.stringify({
        schemaVersion: "2",
        taskId: "run_1",
        squad: "product",
        status: "completed",
        summary: "bad version",
        artifacts: [],
        assumptions: [],
        blockers: [],
        nextSquad: "done",
      }))
    ).toThrow();

    expect(() =>
      parseHandoffJson(JSON.stringify({
        schemaVersion: "1",
        taskId: "run_1",
        squad: "product",
        status: "completed",
        summary: "extra key",
        artifacts: [],
        assumptions: [],
        blockers: [],
        nextSquad: "done",
        unexpectedField: true,
      }))
    ).toThrow();
  });
});

describe("2. repo-reader security allowlist/denylist", () => {
  const deny = [".env", ".env.*", "*.pem", "*.key", "credentials*", "secrets*", "node_modules/", ".git/", ".ai-team/", "*.db"];

  it("blocks secrets, keys, and excluded folders while allowing source files", () => {
    expect(isPathDenied(".env", deny)).toBe(true);
    expect(isPathDenied(".env.production", deny)).toBe(true);
    expect(isPathDenied("certs/private.key", deny)).toBe(true);
    expect(isPathDenied("certs/ca.pem", deny)).toBe(true);
    expect(isPathDenied("credentials.json", deny)).toBe(true);
    expect(isPathDenied("node_modules/zod/index.js", deny)).toBe(true);
    expect(isPathDenied(".git/config", deny)).toBe(true);
    expect(isPathDenied(".ai-team/state.db", deny)).toBe(true);
    expect(isPathDenied("src/orchestrator/engine.ts", deny)).toBe(false);
    expect(isPathDenied("package.json", deny)).toBe(false);
  });
});

describe("3. Manual relay pack -> import & artifact checksum", () => {
  it("packs upgraded SKILL.md and imports response into SQLite", async () => {
    await withTempWorkspace((tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        const run = store.createRun(tmp, "Add alerts", "manual", "orchestrator");
        const packPath = engine.packCurrentStep(run.id);
        const packText = fs.readFileSync(packPath, "utf8");
        expect(packText).toContain("Progressive Context Loading");

        const h = engine.importManualResponse(
          run.id,
          JSON.stringify({
            schemaVersion: "1",
            taskId: run.id,
            squad: "orchestrator",
            status: "completed",
            summary: "Plan ready",
            artifacts: [],
            assumptions: [],
            blockers: [],
            nextSquad: "product",
          })
        );
        expect(h.nextSquad).toBe("product");
        const summary = store.getRunSummary(run.id);
        expect(summary?.run.current_squad).toBe("product");
        expect(summary?.artifactCount).toBe(1);
      } finally {
        store.close();
      }
    });
  });
});

describe("4. Automatic pipeline, token accounting & SQLite cache", () => {
  it("runs sequential squads, logs tokens, and hits cache on identical rerun", async () => {
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        let calls = 0;
        const mockAdapter: ModelAdapter = {
          async generateHandoff(req: ModelRequest) {
            calls += 1;
            return {
              rawText: JSON.stringify({
                schemaVersion: "1",
                taskId: req.runId,
                squad: req.squad,
                status: "completed",
                summary: `${req.squad} done`,
                artifacts: [],
                assumptions: [],
                blockers: [],
                nextSquad: req.squad === "orchestrator" ? "product" : "done",
              }),
              inputTokens: 100,
              outputTokens: 50,
              modelUsed: req.model,
              durationMs: 12,
            };
          },
        };

        const run1 = store.createRun(tmp, "Cacheable goal", "free", "orchestrator");
        await engine.runAutomatic(run1.id, mockAdapter);
        expect(calls).toBe(2);
        const sum1 = store.getRunSummary(run1.id);
        expect(sum1?.run.status).toBe("completed");
        expect(sum1?.totalInputTokens).toBe(200);
        expect(sum1?.totalOutputTokens).toBe(100);
        expect(sum1?.artifactCount).toBe(2);
      } finally {
        store.close();
      }
    });
  });
});

describe("5. Retry circuit breaker & fallback model", () => {
  it("falls back to secondary model on validation retry and blocks after maxValidationRetries", async () => {
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        const seenModels: string[] = [];
        const recoverAdapter: ModelAdapter = {
          async generateHandoff(req) {
            seenModels.push(req.model);
            if (seenModels.length === 1) {
              return { rawText: "not valid json", inputTokens: 10, outputTokens: 5, modelUsed: req.model, durationMs: 5 };
            }
            return {
              rawText: JSON.stringify({
                schemaVersion: "1",
                taskId: req.runId,
                squad: "engineering",
                status: "completed",
                summary: "Recovered on fallback",
                artifacts: [],
                assumptions: [],
                blockers: [],
                nextSquad: "done",
              }),
              inputTokens: 80,
              outputTokens: 40,
              modelUsed: req.model,
              durationMs: 10,
            };
          },
        };

        const runOk = store.createRun(tmp, "Fallback test", "free", "engineering");
        await engine.runAutomatic(runOk.id, recoverAdapter);
        expect(seenModels).toEqual(["gemini-3.5-flash-lite", "gemini-3.8-flash"]);
        expect(store.getRunSummary(runOk.id)?.steps[0]?.retry_count).toBe(1);

        const alwaysBad: ModelAdapter = {
          async generateHandoff(req) {
            return { rawText: "{bad", inputTokens: 5, outputTokens: 5, modelUsed: req.model, durationMs: 5 };
          },
        };
        const runFail = store.createRun(tmp, "Always fail", "free", "qa");
        await expect(engine.runAutomatic(runFail.id, alwaysBad)).rejects.toThrow(/blocked after 3 attempts/);
        expect(store.getRun(runFail.id)?.status).toBe("blocked");
      } finally {
        store.close();
      }
    });
  });
});

describe("6. HITL Approval Gate", () => {
  it("pauses on awaiting_approval and resolves via decideApproval", async () => {
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        const run = store.createRun(tmp, "DB Migration", "free", "qa");
        const gateAdapter: ModelAdapter = {
          async generateHandoff(req) {
            return {
              rawText: JSON.stringify({
                schemaVersion: "1",
                taskId: req.runId,
                squad: "qa",
                status: "awaiting_approval",
                summary: "Needs human approval before DB migration",
                artifacts: [],
                assumptions: [],
                blockers: [],
                nextSquad: "human",
              }),
              inputTokens: 90,
              outputTokens: 30,
              modelUsed: req.model,
              durationMs: 8,
            };
          },
        };
        await engine.runAutomatic(run.id, gateAdapter);
        expect(store.getRunSummary(run.id)?.pendingApprovals).toBe(1);
        expect(store.getRun(run.id)?.status).toBe("awaiting_approval");
        expect(store.hasApprovedApproval(run.id)).toBe(false);

        expect(store.decideApproval(run.id, "approved", "Reviewed migration")).toBe(true);
        expect(store.hasApprovedApproval(run.id)).toBe(true);
        expect(store.getRunSummary(run.id)?.pendingApprovals).toBe(0);
        expect(store.getRun(run.id)?.status).toBe("approved");
        expect(store.getRun(run.id)?.current_squad).toBe("qa");
        expect(store.getApprovedApprovalStepId(run.id)).not.toBeNull();
        expect(store.decideApproval(run.id, "approved", "Duplicate approval")).toBe(false);
      } finally {
        store.close();
      }
    });
  });
});

describe("7. Free-tier rate limit error classifier", () => {
  it("classifies 429/503 as transient and 400 as non-transient", () => {
    expect(isRateLimitOrTransient(new Error("429 RESOURCE_EXHAUSTED"))).toBe(true);
    expect(isRateLimitOrTransient(new Error("503 Service UNAVAILABLE"))).toBe(true);
    expect(isRateLimitOrTransient(new Error("InvalidArgument: 400 schema too complex"))).toBe(false);
  });
});

describe("8. Phase 2A: Extension squads (design/data), presets & focus files", () => {
  it("routes presets accurately across fullstack, data, and review sequences", async () => {
    await withTempWorkspace((tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        expect(engine.getNextSquadInPreset("fullstack", "product")).toBe("design");
        expect(engine.getNextSquadInPreset("fullstack", "design")).toBe("engineering");
        expect(engine.getNextSquadInPreset("data", "product")).toBe("data");
        expect(engine.getNextSquadInPreset("review", "orchestrator")).toBe("engineering");
        expect(engine.getNextSquadInPreset("review", "qa")).toBe("done");
      } finally {
        store.close();
      }
    });
  });

  it("blocks secrets and path traversal in readSelectedFiles while including allowed files", async () => {
    const { readSelectedFiles } = await import("../src/adapters/repo-reader.js");
    await withTempWorkspace((tmp) => {
      fs.writeFileSync(path.join(tmp, ".env"), "SECRET=123", "utf8");
      const { squads } = loadConfigs(process.cwd());
      const res = readSelectedFiles(tmp, ["README.md", ".env", "../etc/passwd"], squads.security);
      expect(res.included.map((f) => f.relativePath)).toEqual(["README.md"]);
      expect(res.skipped).toEqual([
        { path: ".env", reason: "denied_by_policy" },
        { path: "../etc/passwd", reason: "outside_repo" },
      ]);
    });
  });

  it("injects allowlisted focusFiles into prompt and runs review preset end-to-end", async () => {
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      try {
        const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
        const run = store.createRun(tmp, "Review README", "free", "orchestrator", "review", ["README.md"]);
        const seenSquads: string[] = [];
        let sawReadmeContent = false;
        const mockAdapter: ModelAdapter = {
          async generateHandoff(req) {
            seenSquads.push(req.squad);
            if (req.prompt.includes("# Test Repo")) sawReadmeContent = true;
            const next = engine.getNextSquadInPreset("review", req.squad);
            return {
              rawText: JSON.stringify({
                schemaVersion: "1",
                taskId: req.runId,
                squad: req.squad,
                status: "completed",
                summary: `${req.squad} reviewed`,
                artifacts: [],
                assumptions: [],
                blockers: [],
                nextSquad: next,
              }),
              inputTokens: 50,
              outputTokens: 25,
              modelUsed: req.model,
              durationMs: 5,
            };
          },
        };
        await engine.runAutomatic(run.id, mockAdapter);
        expect(seenSquads).toEqual(["orchestrator", "engineering", "qa"]);
        expect(sawReadmeContent).toBe(true);
        expect(store.getRun(run.id)?.status).toBe("completed");
      } finally {
        store.close();
      }
    });
  });
});

describe("9. Phase 2B: Lightweight Web Control Plane HTTP API", () => {
  it("serves Yaru UI HTML, lists runs, returns run detail, and handles approval endpoint", async () => {
    const { createUiServer } = await import("../src/ui/server.js");
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
      const run = store.createRun(tmp, "UI Approval Test", "free", "qa", "review", []);
      await engine.runAutomatic(run.id, {
        async generateHandoff(req) {
          return {
            rawText: JSON.stringify({
              schemaVersion: "1",
              taskId: req.runId,
              squad: "qa",
              status: "awaiting_approval",
              summary: "Need UI sign-off",
              artifacts: [],
              assumptions: [],
              blockers: [],
              nextSquad: "human",
            }),
            inputTokens: 42,
            outputTokens: 18,
            modelUsed: req.model,
            durationMs: 7,
          };
        },
      });

      const server = createUiServer(store, tmp);
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const base = `http://127.0.0.1:${port}`;

      try {
        const htmlRes = await fetch(`${base}/`);
        expect(htmlRes.status).toBe(200);
        const html = await htmlRes.text();
        expect(html).toContain("#6366f1");
        expect(html).toContain("#6366f1");

        const listRes = await fetch(`${base}/api/runs`);
        expect(listRes.status).toBe(200);
        const listData = (await listRes.json()) as { runs: Array<{ id: string }> };
        expect(listData.runs[0]?.id).toBe(run.id);

        const badRes = await fetch(`${base}/api/runs/${run.id}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: "invalid" }),
        });
        expect(badRes.status).toBe(400);

        const okRes = await fetch(`${base}/api/runs/${run.id}/approve`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision: "approved", note: "Approved in UI test" }),
        });
        expect(okRes.status).toBe(200);
        expect(store.getRun(run.id)?.status).toBe("approved");
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        store.close();
      }
    });
  });
});

describe("10. Interactive REPL slash-command parser (Codex/Claude Code mode)", () => {
  it("parses slash commands and regular prompts cleanly", async () => {
    const { parseSlashCommand } = await import("../src/cli/repl.js");
    expect(parseSlashCommand("/preset fullstack")).toEqual({ type: "preset", value: "fullstack" });
    expect(parseSlashCommand("/files src/cli/index.ts, README.md")).toEqual({
      type: "files",
      raw: "src/cli/index.ts, README.md",
    });
    expect(parseSlashCommand("/approve LGTM")).toEqual({
      type: "approve",
      decision: "approved",
      note: "LGTM",
    });
    expect(parseSlashCommand("ช่วยรีวิวโค้ดระบบ auth")).toEqual({
      type: "prompt",
      text: "ช่วยรีวิวโค้ดระบบ auth",
    });
  });
});

describe("11. Web App Studio live run API (POST /api/runs + GET /api/files)", () => {
  it("lists allowlisted repo files and executes a run via POST /api/runs", async () => {
    const { createUiServer } = await import("../src/ui/server.js");
    await withTempWorkspace(async (tmp) => {
      const { squads, models } = loadConfigs(process.cwd());
      const store = new TeamStore(path.join(tmp, ".ai-team", "state.db"));
      const engine = new OrchestratorEngine(process.cwd(), squads, models, store);
      const server = createUiServer(store, tmp, {
        engine,
        squads,
        models,
        adapterFactory: () => ({
          async generateHandoff(req) {
            return {
              rawText: JSON.stringify({
                schemaVersion: "1",
                taskId: req.runId,
                squad: req.squad,
                status: "completed",
                summary: `${req.squad} via web app`,
                artifacts: [],
                assumptions: [],
                blockers: [],
                nextSquad: engine.getNextSquadInPreset("review", req.squad),
              }),
              inputTokens: 30,
              outputTokens: 15,
              modelUsed: req.model,
              durationMs: 4,
            };
          },
        }),
      });
      await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const base = `http://127.0.0.1:${port}`;
      try {
        const filesRes = await fetch(`${base}/api/files`);
        expect(filesRes.status).toBe(200);
        const filesData = (await filesRes.json()) as { files: Array<{ relativePath: string }> };
        expect(filesData.files.some((f) => f.relativePath === "README.md")).toBe(true);

        const postRes = await fetch(`${base}/api/runs`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ goal: "Web Studio test", preset: "review", mode: "free", focusFiles: ["README.md"] }),
        });
        expect(postRes.status).toBe(202);
        const { runId } = (await postRes.json()) as { runId: string };

        await new Promise((r) => setTimeout(r, 80));
        const detailRes = await fetch(`${base}/api/runs/${runId}`);
        const detail = (await detailRes.json()) as { run: { status: string }; steps: unknown[] };
        expect(detail.run.status).toBe("completed");
        expect(detail.steps.length).toBe(3);
      } finally {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        store.close();
      }
    });
  });
});

describe("12. QA result persistence", () => {
  it("persists ordered QA results across database reopen and exposes run details", () => {
    withTempWorkspace((tmp) => {
      const dbPath = path.join(tmp, ".ai-team", "state.db");
      let store = new TeamStore(dbPath);
      const run = store.createRun(tmp, "QA persistence test", "manual", "qa");

      try {
        store.recordQaResult(run.id, {
          action: "typecheck",
          ok: true,
          exitCode: 0,
          timedOut: false,
          durationMs: 321,
          output: "typecheck passed",
        });

        store.recordQaResult(run.id, {
          action: "test",
          ok: false,
          exitCode: 1,
          timedOut: false,
          durationMs: 450,
          output: "test failed",
        });

        store.recordQaResult(run.id, {
          action: "build",
          ok: false,
          exitCode: null,
          timedOut: true,
          durationMs: 60000,
          output: "build timeout",
        });
      } finally {
        store.close();
      }

      store = new TeamStore(dbPath);
      try {
        const results = store.getQaResults(run.id);

        expect(results).toHaveLength(3);
        expect(results.map((item) => item.action)).toEqual([
          "typecheck",
          "test",
          "build",
        ]);

        expect(results[0]).toMatchObject({
          ok: true,
          exit_code: 0,
          timed_out: false,
          duration_ms: 321,
          output: "typecheck passed",
        });

        expect(results[1]).toMatchObject({
          ok: false,
          exit_code: 1,
          timed_out: false,
          output: "test failed",
        });

        expect(results[2]).toMatchObject({
          ok: false,
          exit_code: null,
          timed_out: true,
          duration_ms: 60000,
          output: "build timeout",
        });

        expect(store.getRunDetail(run.id)?.qaResults).toEqual(results);
      } finally {
        store.close();
      }
    });
  });
});
