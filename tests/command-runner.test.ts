import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { detectVerifyScripts, runVerifyCommand } from "../src/adapters/command-runner.js";

describe("Allowlisted command-runner", () => {
  it("detects only allowlisted scripts (typecheck, test, build) from package.json", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-cmd-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "package.json"),
        JSON.stringify({
          name: "sample",
          scripts: {
            typecheck: "echo ok",
            test: "echo ok",
            danger: "rm -rf /",
          },
        }),
        "utf8"
      );
      expect(detectVerifyScripts(tmpDir)).toEqual(["typecheck", "test"]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("runs allowlisted npm script, captures output, and scrubs secret env vars", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-run-"));
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "SUPER_SECRET_DO_NOT_LEAK";
    try {
      fs.writeFileSync(
        path.join(tmpDir, "package.json"),
        JSON.stringify({
          name: "sample-run",
          scripts: {
            test: "node -e \"console.log('OK_TEST:' + (process.env.GEMINI_API_KEY || 'SCRUBBED'))\"",
            build: "node -e \"console.error('BUILD_BOOM'); process.exit(1)\"",
          },
        }),
        "utf8"
      );

      const pass = await runVerifyCommand(tmpDir, "test");
      expect(pass.ok).toBe(true);
      expect(pass.exitCode).toBe(0);
      expect(pass.output).toContain("OK_TEST:SCRUBBED");
      expect(pass.output).not.toContain("SUPER_SECRET_DO_NOT_LEAK");

      const fail = await runVerifyCommand(tmpDir, "build");
      expect(fail.ok).toBe(false);
      expect(fail.exitCode).toBe(1);
      expect(fail.output).toContain("BUILD_BOOM");
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("enforces timeout on long-running scripts cleanly", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-agent-team-to-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "package.json"),
        JSON.stringify({
          name: "sample-timeout",
          scripts: {
            test: "node -e \"setTimeout(() => {}, 5000)\"",
          },
        }),
        "utf8"
      );

      const res = await runVerifyCommand(tmpDir, "test", { timeoutMs: 250 });
      expect(res.ok).toBe(false);
      expect(res.timedOut).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
