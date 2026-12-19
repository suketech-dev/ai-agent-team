import {
  ALLOWED_VERIFY_ACTIONS,
  runVerifyCommand,
} from "./command-runner.js";
import type {
  VerifyAction,
  VerifyRunOptions,
  VerifyRunResult,
} from "./command-runner.js";

export type VerifyCommandRunner = (
  repoRoot: string,
  action: VerifyAction,
  opts?: VerifyRunOptions
) => Promise<VerifyRunResult>;

export interface AutonomousQaResult {
  ok: boolean;
  results: VerifyRunResult[];
  failedAction: VerifyAction | null;
}

/** Runs typecheck -> test -> build sequentially and stops at first failure. */
export async function runAutonomousQa(
  repoRoot: string,
  runner: VerifyCommandRunner = runVerifyCommand
): Promise<AutonomousQaResult> {
  const results: VerifyRunResult[] = [];

  for (const action of ALLOWED_VERIFY_ACTIONS) {
    const startedAt = Date.now();

    try {
      const result = await runner(repoRoot, action);
      results.push(result);

      if (!result.ok || result.timedOut) {
        return { ok: false, results, failedAction: action };
      }
    } catch (error) {
      results.push({
        ok: false,
        action,
        command: `npm run ${action}`,
        exitCode: -1,
        timedOut: false,
        durationMs: Math.max(0, Date.now() - startedAt),
        output: error instanceof Error ? error.message : String(error),
      });

      return { ok: false, results, failedAction: action };
    }
  }

  return { ok: true, results, failedAction: null };
}
