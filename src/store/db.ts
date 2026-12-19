import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";
import type { Handoff, SquadId } from "../contracts/handoff.js";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export type RunMode = "free" | "manual";

export interface RunRow {
  id: string;
  target_repo: string;
  goal: string;
  mode: RunMode;
  preset: string;
  focus_files: string;
  status: string;
  current_squad: SquadId | null;
  created_at: string;
  updated_at: string;
}

export type QaAction = "typecheck" | "test" | "build";

export interface QaResultInput {
  action: QaAction;
  ok: boolean;
  exitCode: number | null;
  timedOut: boolean;
  durationMs: number;
  output: string;
}

export interface QaResultRow {
  id: number;
  run_id: string;
  action: QaAction;
  ok: boolean;
  exit_code: number | null;
  timed_out: boolean;
  duration_ms: number;
  output: string;
  created_at: string;
}

export interface StepSummaryRow {
  squad: string;
  model: string;
  status: string;
  input_tokens: number;
  output_tokens: number;
  retry_count: number;
  duration_ms: number;
}

export class TeamStore {
  private readonly db: DatabaseSyncType;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.migrate();
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  }

  private migrate(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS runs (
        id TEXT PRIMARY KEY,
        target_repo TEXT NOT NULL,
        goal TEXT NOT NULL,
        mode TEXT NOT NULL,
        preset TEXT NOT NULL DEFAULT 'core',
        focus_files TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL,
        current_squad TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS steps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        squad TEXT NOT NULL,
        model TEXT NOT NULL,
        input_tokens INTEGER NOT NULL DEFAULT 0,
        output_tokens INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL,
        handoff_json TEXT NOT NULL,
        retry_count INTEGER NOT NULL DEFAULT 0,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        cache_hash TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS artifacts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        step_id INTEGER NOT NULL REFERENCES steps(id) ON DELETE CASCADE,
        path TEXT NOT NULL,
        kind TEXT NOT NULL,
        checksum TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS approvals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        step_id INTEGER NOT NULL REFERENCES steps(id) ON DELETE CASCADE,
        action TEXT NOT NULL,
        decision TEXT NOT NULL DEFAULT 'pending',
        note TEXT,
        decided_at TEXT
      );

      CREATE TABLE IF NOT EXISTS qa_results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        run_id TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
        action TEXT NOT NULL CHECK(action IN ('typecheck', 'test', 'build')),
        ok INTEGER NOT NULL CHECK(ok IN (0, 1)),
        exit_code INTEGER,
        timed_out INTEGER NOT NULL CHECK(timed_out IN (0, 1)),
        duration_ms INTEGER NOT NULL CHECK(duration_ms >= 0),
        output TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    this.ensureColumn("runs", "preset", "TEXT NOT NULL DEFAULT 'core'");
    this.ensureColumn("runs", "focus_files", "TEXT NOT NULL DEFAULT '[]'");
    this.ensureColumn("steps", "input_tokens", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("steps", "output_tokens", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("steps", "retry_count", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("steps", "duration_ms", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("steps", "cache_hash", "TEXT");

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_steps_cache_hash ON steps(cache_hash);
      CREATE INDEX IF NOT EXISTS idx_steps_run_id ON steps(run_id);
      CREATE INDEX IF NOT EXISTS idx_approvals_run_id ON approvals(run_id);
      CREATE INDEX IF NOT EXISTS idx_qa_results_run_id ON qa_results(run_id, id);
    `);
  }

  createRun(
    targetRepo: string,
    goal: string,
    mode: RunMode,
    initialSquad: SquadId = "orchestrator",
    preset = "core",
    focusFiles: string[] = []
  ): RunRow {
    const id = `run_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO runs (id, target_repo, goal, mode, preset, focus_files, status, current_squad, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'running', ?, ?, ?)`
      )
      .run(id, path.resolve(targetRepo), goal, mode, preset, JSON.stringify(focusFiles), initialSquad, now, now);
    return this.getRun(id)!;
  }

  getRun(runId: string): RunRow | undefined {
    return this.db.prepare(`SELECT * FROM runs WHERE id = ?`).get(runId) as RunRow | undefined;
  }

  listRuns(limit = 20): RunRow[] {
    return this.db
      .prepare(`SELECT * FROM runs ORDER BY created_at DESC LIMIT ?`)
      .all(limit) as unknown as RunRow[];
  }

  updateRun(runId: string, status: string, currentSquad: SquadId | null): void {
    this.db
      .prepare(`UPDATE runs SET status = ?, current_squad = ?, updated_at = ? WHERE id = ?`)
      .run(status, currentSquad, new Date().toISOString(), runId);
  }

  findCachedHandoff(cacheHash: string): Handoff | null {
    const row = this.db
      .prepare(
        `SELECT handoff_json FROM steps WHERE cache_hash = ? AND status = 'completed' ORDER BY id DESC LIMIT 1`
      )
      .get(cacheHash) as { handoff_json: string } | undefined;
    return row ? (JSON.parse(row.handoff_json) as Handoff) : null;
  }

  recordStep(params: {
    runId: string;
    squad: SquadId;
    model: string;
    inputTokens: number;
    outputTokens: number;
    handoff: Handoff;
    retryCount: number;
    durationMs: number;
    cacheHash?: string;
  }): number {
    const res = this.db
      .prepare(
        `INSERT INTO steps (run_id, squad, model, input_tokens, output_tokens, status, handoff_json, retry_count, duration_ms, cache_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        params.runId,
        params.squad,
        params.model,
        params.inputTokens,
        params.outputTokens,
        params.handoff.status,
        JSON.stringify(params.handoff),
        params.retryCount,
        params.durationMs,
        params.cacheHash ?? null,
        new Date().toISOString()
      );
    return Number(res.lastInsertRowid);
  }

  recordArtifact(runId: string, stepId: number, artifactPath: string, kind: string, content: string): string {
    const checksum = crypto.createHash("sha256").update(content).digest("hex");
    this.db
      .prepare(`INSERT INTO artifacts (run_id, step_id, path, kind, checksum) VALUES (?, ?, ?, ?, ?)`)
      .run(runId, stepId, artifactPath, kind, checksum);
    return checksum;
  }

  createApproval(runId: string, stepId: number, action: string): void {
    this.db
      .prepare(`INSERT INTO approvals (run_id, step_id, action, decision) VALUES (?, ?, ?, 'pending')`)
      .run(runId, stepId, action);
  }

  decideApproval(runId: string, decision: "approved" | "rejected", note?: string): boolean {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const run = this.getRun(runId);

      if (!run || run.status !== "awaiting_approval") {
        this.db.exec("ROLLBACK");
        return false;
      }

      const now = new Date().toISOString();

      const approval = this.db
        .prepare(
          `UPDATE approvals
           SET decision = ?, note = ?, decided_at = ?
           WHERE id = (
             SELECT id FROM approvals
             WHERE run_id = ? AND decision = 'pending'
             ORDER BY id DESC LIMIT 1
           )`
        )
        .run(decision, note ?? null, now, runId);

      if (Number(approval.changes) !== 1) {
        this.db.exec("ROLLBACK");
        return false;
      }

      const updated = this.db
        .prepare(
          `UPDATE runs
           SET status = ?, updated_at = ?
           WHERE id = ? AND status = 'awaiting_approval'`
        )
        .run(decision, now, runId);

      if (Number(updated.changes) !== 1) {
        throw new Error("Approval state transition failed");
      }

      this.db.exec("COMMIT");
      return true;
    } catch (error) {
      try {
        this.db.exec("ROLLBACK");
      } catch {}
      throw error;
    }
  }

  hasApprovedApproval(runId: string): boolean {
    const row = this.db
      .prepare(
        `SELECT 1 AS approved
         FROM approvals
         WHERE run_id = ? AND decision = 'approved'
         LIMIT 1`
      )
      .get(runId);
    return Boolean(row);
  }

  getApprovedApprovalStepId(runId: string): number | null {
    const row = this.db
      .prepare(
        `SELECT step_id FROM approvals
         WHERE run_id = ? AND decision = 'approved'
         ORDER BY id DESC LIMIT 1`
      )
      .get(runId) as { step_id: number } | undefined;

    return row ? Number(row.step_id) : null;
  }

  getStepHandoff(runId: string, stepId: number): Handoff | null {
    const row = this.db
      .prepare(
        `SELECT handoff_json FROM steps
         WHERE run_id = ? AND id = ?`
      )
      .get(runId, stepId) as { handoff_json: string } | undefined;

    return row ? (JSON.parse(row.handoff_json) as Handoff) : null;
  }

  getLatestHandoff(runId: string): Handoff | null {
    const row = this.db
      .prepare(`SELECT handoff_json FROM steps WHERE run_id = ? ORDER BY id DESC LIMIT 1`)
      .get(runId) as { handoff_json: string } | undefined;
    return row ? (JSON.parse(row.handoff_json) as Handoff) : null;
  }

  getRunSummary(runId: string): {
    run: RunRow;
    steps: StepSummaryRow[];
    totalInputTokens: number;
    totalOutputTokens: number;
    artifactCount: number;
    pendingApprovals: number;
  } | null {
    const run = this.getRun(runId);
    if (!run) return null;
    const steps = this.db
      .prepare(
        `SELECT squad, model, status, input_tokens, output_tokens, retry_count, duration_ms
         FROM steps WHERE run_id = ? ORDER BY id ASC`
      )
      .all(runId) as unknown as StepSummaryRow[];
    const totals = steps.reduce(
      (acc, s) => ({ input: acc.input + s.input_tokens, output: acc.output + s.output_tokens }),
      { input: 0, output: 0 }
    );
    const art = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM artifacts WHERE run_id = ?`)
      .get(runId) as { cnt: number };
    const pending = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM approvals WHERE run_id = ? AND decision = 'pending'`)
      .get(runId) as { cnt: number };
    return {
      run,
      steps,
      totalInputTokens: totals.input,
      totalOutputTokens: totals.output,
      artifactCount: Number(art.cnt),
      pendingApprovals: Number(pending.cnt),
    };
  }


  getRunDetail(runId: string): {
    run: RunRow;
    steps: Array<StepSummaryRow & { handoff: Handoff; created_at: string }>;
    artifacts: Array<{ path: string; kind: string; checksum: string }>;
    approvals: Array<{ id: number; action: string; decision: string; note: string | null; decided_at: string | null }>;
    qaResults: QaResultRow[];
    totalInputTokens: number;
    totalOutputTokens: number;
    artifactCount: number;
    pendingApprovals: number;
  } | null {
    const summary = this.getRunSummary(runId);
    if (!summary) return null;
    const rawSteps = this.db
      .prepare(
        `SELECT squad, model, status, input_tokens, output_tokens, retry_count, duration_ms, handoff_json, created_at
         FROM steps WHERE run_id = ? ORDER BY id ASC`
      )
      .all(runId) as unknown as Array<StepSummaryRow & { handoff_json: string; created_at: string }>;
    const steps = rawSteps.map(({ handoff_json, ...rest }) => ({
      ...rest,
      handoff: JSON.parse(handoff_json) as Handoff,
    }));
    const artifacts = this.db
      .prepare(`SELECT path, kind, checksum FROM artifacts WHERE run_id = ? ORDER BY id ASC`)
      .all(runId) as unknown as Array<{ path: string; kind: string; checksum: string }>;
    const approvals = this.db
      .prepare(`SELECT id, action, decision, note, decided_at FROM approvals WHERE run_id = ? ORDER BY id ASC`)
      .all(runId) as unknown as Array<{ id: number; action: string; decision: string; note: string | null; decided_at: string | null }>;
    return { ...summary, steps, artifacts, approvals, qaResults: this.getQaResults(runId) };
  }

  recordQaResult(runId: string, result: QaResultInput): number {
    if (!this.getRun(runId)) {
      throw new Error(`Run not found: ${runId}`);
    }

    if (!Number.isFinite(result.durationMs) || result.durationMs < 0) {
      throw new Error("Invalid QA duration");
    }

    if (result.exitCode !== null && !Number.isInteger(result.exitCode)) {
      throw new Error("Invalid QA exit code");
    }

    const res = this.db
      .prepare(
        `INSERT INTO qa_results
          (run_id, action, ok, exit_code, timed_out, duration_ms, output, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        runId,
        result.action,
        result.ok ? 1 : 0,
        result.exitCode,
        result.timedOut ? 1 : 0,
        Math.trunc(result.durationMs),
        result.output,
        new Date().toISOString()
      );

    return Number(res.lastInsertRowid);
  }

  getQaResults(runId: string): QaResultRow[] {
    const rows = this.db
      .prepare(
        `SELECT id, run_id, action, ok, exit_code, timed_out,
                duration_ms, output, created_at
         FROM qa_results
         WHERE run_id = ?
         ORDER BY id ASC`
      )
      .all(runId) as Array<
        Omit<QaResultRow, "ok" | "timed_out"> & {
          ok: number;
          timed_out: number;
        }
      >;

    return rows.map((row) => ({
      ...row,
      ok: row.ok === 1,
      timed_out: row.timed_out === 1,
    }));
  }

  close(): void {
    this.db.close();
  }
}
