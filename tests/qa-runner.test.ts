import { describe, expect, it } from "vitest";
import {
  runAutonomousQa,
  type VerifyCommandRunner,
} from "../src/adapters/qa-runner.js";
import type {
  VerifyAction,
  VerifyRunResult,
} from "../src/adapters/command-runner.js";

function result(
  action: VerifyAction,
  overrides: Partial<VerifyRunResult> = {}
): VerifyRunResult {
  return {
    ok: true,
    action,
    command: `npm run ${action}`,
    exitCode: 0,
    timedOut: false,
    durationMs: 10,
    output: `${action} passed`,
    ...overrides,
  };
}

describe("Autonomous QA pipeline", () => {
  it("runs all actions sequentially when all pass", async () => {
    const calls: VerifyAction[] = [];
    const runner: VerifyCommandRunner = async (_repo, action) => {
      calls.push(action);
      return result(action);
    };

    const qa = await runAutonomousQa("/tmp/project", runner);

    expect(calls).toEqual(["typecheck", "test", "build"]);
    expect(qa.ok).toBe(true);
    expect(qa.failedAction).toBe(null);
    expect(qa.results).toHaveLength(3);
  });

  it("stops at the first non-zero exit code", async () => {
    const calls: VerifyAction[] = [];
    const runner: VerifyCommandRunner = async (_repo, action) => {
      calls.push(action);
      return action === "test"
        ? result(action, { ok: false, exitCode: 1, output: "test failed" })
        : result(action);
    };

    const qa = await runAutonomousQa("/tmp/project", runner);

    expect(calls).toEqual(["typecheck", "test"]);
    expect(qa.ok).toBe(false);
    expect(qa.failedAction).toBe("test");
    expect(qa.results[1]?.output).toBe("test failed");
  });

  it("stops on timeout", async () => {
    const calls: VerifyAction[] = [];
    const runner: VerifyCommandRunner = async (_repo, action) => {
      calls.push(action);
      return result(action, {
        ok: false,
        exitCode: null,
        timedOut: true,
        output: "timeout",
      });
    };

    const qa = await runAutonomousQa("/tmp/project", runner);

    expect(calls).toEqual(["typecheck"]);
    expect(qa.ok).toBe(false);
    expect(qa.failedAction).toBe("typecheck");
    expect(qa.results[0]?.timedOut).toBe(true);
  });

  it("records thrown runner errors and stops", async () => {
    const calls: VerifyAction[] = [];
    const runner: VerifyCommandRunner = async (_repo, action) => {
      calls.push(action);
      throw new Error("Injected failure");
    };

    const qa = await runAutonomousQa("/tmp/project", runner);

    expect(calls).toEqual(["typecheck"]);
    expect(qa.ok).toBe(false);
    expect(qa.results[0]).toMatchObject({
      ok: false,
      exitCode: -1,
      output: "Injected failure",
    });
  });
});
