import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { ModelsConfig, SquadsConfig } from "../config.js";
import { parseHandoffJson, type Handoff, type NextSquad, type SquadId } from "../contracts/handoff.js";
import { readRepoSnapshot, readSelectedFiles } from "../adapters/repo-reader.js";
import { writeManualPack } from "../adapters/manual-relay.js";
import type { ModelAdapter } from "../adapters/types.js";
import type { TeamStore } from "../store/db.js";

export class OrchestratorEngine {
  constructor(
    private readonly rootDir: string,
    private readonly squadsConfig: SquadsConfig,
    private readonly modelsConfig: ModelsConfig,
    private readonly store: TeamStore
  ) {}

  getNextSquadInPreset(preset: string, currentSquad: SquadId): NextSquad {
    const seq = this.squadsConfig.presets[preset] ?? this.squadsConfig.presets.core ?? this.squadsConfig.activeSquads;
    const idx = seq.indexOf(currentSquad);
    if (idx >= 0 && idx + 1 < seq.length) {
      return seq[idx + 1] as NextSquad;
    }
    return "done";
  }

  buildSquadPrompt(params: {
    runId: string;
    squad: SquadId;
    preset: string;
    focusFiles: string[];
    goal: string;
    targetRepo: string;
    previousHandoff: Handoff | null;
  }): { systemInstruction: string; prompt: string; cacheHash: string } {
    const def = this.squadsConfig.squads[params.squad];
    const skillPath = path.join(this.rootDir, def.skillFile);
    const skillText = fs.existsSync(skillPath) ? fs.readFileSync(skillPath, "utf8") : "";
    const expectedNext = this.getNextSquadInPreset(params.preset, params.squad);

    const files = readRepoSnapshot(params.targetRepo, this.squadsConfig.security);
    const fileIndex = files.map((f) => `- ${f.relativePath} (${f.bytes} bytes)`).join("\n");

    const selected = readSelectedFiles(params.targetRepo, params.focusFiles, this.squadsConfig.security);
    const focusBlock =
      selected.included.length > 0
        ? selected.included
            .map((f) => `### File: ${f.relativePath}\n\`\`\`\n${f.content}\n\`\`\``)
            .join("\n\n")
        : "";

    const systemInstruction = [
      `You are the ${def.role} (${params.squad}).`,
      `Workflow preset: "${params.preset}".`,
      `Respond strictly with valid JSON matching Handoff schema v1.`,
      `Default nextSquad if completed: "${expectedNext}".`,
      skillText,
    ].join("\n\n");

    const promptParts = [
      `Run ID: ${params.runId}`,
      `Goal: ${params.goal}`,
      `Target Repo Files (allowlisted snapshot):\n${fileIndex || "(empty or no allowlisted files)"}`,
    ];
    if (focusBlock) {
      promptParts.push(`Focused File Contents (allowlisted):\n${focusBlock}`);
    }
    promptParts.push(
      params.previousHandoff
        ? `Previous Handoff JSON:\n${JSON.stringify(params.previousHandoff, null, 2)}`
        : "Previous Handoff: none (first step)."
    );
    promptParts.push(
      `Return ONLY the Handoff JSON object with taskId="${params.runId}", squad="${params.squad}", schemaVersion="1".`
    );
    const prompt = promptParts.join("\n\n");

    const cacheHash = crypto
      .createHash("sha256")
      .update(`${params.squad}|${params.preset}|${this.modelsConfig.routes[params.squad].primary}|${systemInstruction}|${prompt}`)
      .digest("hex");

    return { systemInstruction, prompt, cacheHash };
  }

  private parseFocusFiles(raw: string): string[] {
    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  packCurrentStep(runId: string): string {
    const run = this.store.getRun(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);
    const squad = run.current_squad ?? "orchestrator";
    const prev = this.store.getLatestHandoff(runId);
    const built = this.buildSquadPrompt({
      runId,
      squad,
      preset: run.preset,
      focusFiles: this.parseFocusFiles(run.focus_files),
      goal: run.goal,
      targetRepo: run.target_repo,
      previousHandoff: prev,
    });
    const outDir = path.join(run.target_repo, ".ai-team", "runs", runId);
    return writeManualPack({
      outDir,
      runId,
      squad,
      targetRepo: run.target_repo,
      systemInstruction: built.systemInstruction,
      prompt: built.prompt,
    });
  }

  importManualResponse(runId: string, rawText: string): Handoff {
    const run = this.store.getRun(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);
    const handoff = parseHandoffJson(rawText);
    const stepId = this.store.recordStep({
      runId,
      squad: handoff.squad,
      model: "manual-google-ai-pro",
      inputTokens: 0,
      outputTokens: 0,
      handoff,
      retryCount: 0,
      durationMs: 0,
    });
    this.persistArtifact(run.target_repo, runId, stepId, handoff);
    this.advanceRunState(runId, handoff, stepId);
    return handoff;
  }

  async runAutomatic(runId: string, adapter: ModelAdapter): Promise<void> {
    const run = this.store.getRun(runId);
    if (!run) throw new Error(`Run not found: ${runId}`);

    if (run.status !== "running" && run.status !== "blocked") {
      throw new Error(
        `Run cannot execute from status "${run.status}"`
      );
    }

    if (run.status === "blocked" && !run.current_squad) {
      throw new Error("Blocked run has no active squad to resume");
    }

    let currentSquad: SquadId | null = run.current_squad ?? "orchestrator";
    let previousHandoff: Handoff | null = this.store.getLatestHandoff(runId);
    const focusFiles = this.parseFocusFiles(run.focus_files);

    while (currentSquad) {
      const activeSquad: SquadId = currentSquad;
      const route = this.modelsConfig.routes[activeSquad];
      const built = this.buildSquadPrompt({
        runId,
        squad: activeSquad,
        preset: run.preset,
        focusFiles,
        goal: run.goal,
        targetRepo: run.target_repo,
        previousHandoff,
      });

      const cached = this.store.findCachedHandoff(built.cacheHash);
      if (cached) {
        const stepId = this.store.recordStep({
          runId,
          squad: activeSquad,
          model: `${route.primary}:cache`,
          inputTokens: 0,
          outputTokens: 0,
          handoff: cached,
          retryCount: 0,
          durationMs: 0,
          cacheHash: built.cacheHash,
        });
        this.persistArtifact(run.target_repo, runId, stepId, cached);
        currentSquad = this.advanceRunState(runId, cached, stepId);
        previousHandoff = cached;
        continue;
      }

      let handoff: Handoff | null = null;
      let retryCount = 0;
      let lastError: unknown;

      while (retryCount <= this.modelsConfig.maxValidationRetries) {
        const model = retryCount > 0 && route.fallback ? route.fallback : route.primary;
        try {
          const res = await adapter.generateHandoff({
            runId,
            squad: activeSquad,
            model,
            systemInstruction: built.systemInstruction,
            prompt:
              retryCount === 0
                ? built.prompt
                : `${built.prompt}\n\nPrevious output failed validation (${String(lastError)}). Return valid JSON strictly.`,
            maxOutputTokens: this.modelsConfig.maxOutputTokens,
          });
          handoff = parseHandoffJson(res.rawText);
          const stepId = this.store.recordStep({
            runId,
            squad: activeSquad,
            model: res.modelUsed,
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            handoff,
            retryCount,
            durationMs: res.durationMs,
            cacheHash: built.cacheHash,
          });
          this.persistArtifact(run.target_repo, runId, stepId, handoff);
          currentSquad = this.advanceRunState(runId, handoff, stepId);
          previousHandoff = handoff;
          break;
        } catch (err) {
          lastError = err;
          retryCount += 1;
        }
      }

      if (!handoff) {
        this.store.updateRun(runId, "blocked", activeSquad);
        throw new Error(`Squad "${activeSquad}" blocked after ${retryCount} attempts: ${String(lastError)}`);
      }
    }
  }

  private persistArtifact(targetRepo: string, runId: string, stepId: number, handoff: Handoff): void {
    const dir = path.join(targetRepo, ".ai-team", "runs", runId);
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, `${handoff.squad}-handoff.json`);
    const content = JSON.stringify(handoff, null, 2);
    fs.writeFileSync(filePath, content, "utf8");
    const kind = this.squadsConfig.squads[handoff.squad].artifactKind;
    this.store.recordArtifact(runId, stepId, path.relative(targetRepo, filePath), kind, content);
  }

  private advanceRunState(runId: string, handoff: Handoff, stepId: number): SquadId | null {
    if (handoff.status === "awaiting_approval" || handoff.nextSquad === "human") {
      this.store.createApproval(runId, stepId, handoff.summary);
      this.store.updateRun(runId, "awaiting_approval", handoff.squad);
      return null;
    }
    if (handoff.status === "blocked") {
      this.store.updateRun(runId, "blocked", handoff.squad);
      return null;
    }
    if (handoff.nextSquad === "done") {
      this.store.updateRun(runId, "completed", null);
      return null;
    }
    this.store.updateRun(runId, "running", handoff.nextSquad);
    return handoff.nextSquad;
  }
}
