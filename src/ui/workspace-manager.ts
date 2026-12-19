import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ModelsConfig, SquadsConfig } from "../config.js";
import { GeminiFreeAdapter } from "../adapters/gemini-free.js";
import type { ModelAdapter } from "../adapters/types.js";
import { OrchestratorEngine } from "../orchestrator/engine.js";
import { TeamStore } from "../store/db.js";

export interface WorkspaceDeps {
  engine: OrchestratorEngine;
  squads: SquadsConfig;
  models: ModelsConfig;
  adapterFactory?: () => ModelAdapter;
}

export interface ProjectSummary {
  name: string;
  path: string;
}

export function listProjectsUnderHome(): ProjectSummary[] {
  const projectsRoot = path.join(os.homedir(), "Projects");
  if (!fs.existsSync(projectsRoot)) return [];
  try {
    return fs
      .readdirSync(projectsRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith(".") && d.name !== "node_modules")
      .map((d) => ({ name: d.name, path: path.join(projectsRoot, d.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

export function resolveAllowedProjectDir(
  inputPath: string
): { ok: true; absPath: string } | { ok: false; error: string } {
  const expanded = inputPath.startsWith("~/")
    ? path.join(os.homedir(), inputPath.slice(2))
    : inputPath === "~"
      ? os.homedir()
      : inputPath;
  const resolved = path.resolve(expanded);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
    return { ok: false, error: "ไม่พบโฟลเดอร์โปรเจกต์ที่ระบุ" };
  }
  const realTarget = fs.realpathSync(resolved);
  const realHome = fs.realpathSync(os.homedir());
  const allowedRoots = [realHome];
  if (process.env.VITEST) {
    allowedRoots.push(fs.realpathSync(os.tmpdir()));
  }
  const insideAllowed = allowedRoots.some(
    (root) => realTarget === root || realTarget.startsWith(root + path.sep)
  );
  if (!insideAllowed) {
    return { ok: false, error: "อนุญาตให้เปิดเฉพาะโฟลเดอร์ภายใต้ Home Directory เท่านั้น" };
  }
  return { ok: true, absPath: realTarget };
}

export class WorkspaceManager {
  private activeRepo: string;
  private activeStore: TeamStore;
  private activeEngine: OrchestratorEngine | null;
  private ownsStore = false;

  constructor(
    initialStore: TeamStore,
    initialRepo: string,
    private readonly toolRoot: string,
    private readonly deps?: WorkspaceDeps,
    private readonly isOperationBusy: () => boolean = () => false
  ) {
    this.activeStore = initialStore;
    this.activeRepo = initialRepo;
    this.activeEngine = deps?.engine ?? null;
  }

  get repo(): string {
    return this.activeRepo;
  }

  get store(): TeamStore {
    return this.activeStore;
  }

  get engine(): OrchestratorEngine | null {
    return this.activeEngine;
  }

  get current(): ProjectSummary {
    return { name: path.basename(this.activeRepo), path: this.activeRepo };
  }

  get denyPatterns(): string[] {
    return this.deps?.squads.security.denyPatterns ?? [];
  }

  createAdapter(): ModelAdapter {
    if (!this.deps) {
      throw new Error("Orchestrator dependencies unavailable");
    }
    if (this.deps.adapterFactory) {
      return this.deps.adapterFactory();
    }
    return new GeminiFreeAdapter({
      maxBackoffRetries: this.deps.models.maxBackoffRetries,
      baseBackoffMs: this.deps.models.baseBackoffMs,
    });
  }

  switchProject(
    inputPath: string
  ): { ok: true; current: ProjectSummary } | { ok: false; error: string } {
    if (this.isOperationBusy()) {
      return {
        ok: false,
        error: "Cannot switch project while an operation is in progress",
      };
    }

    const checked = resolveAllowedProjectDir(inputPath);
    if (!checked.ok) {
      return checked;
    }
    if (checked.absPath !== this.activeRepo) {
      const dbDir = path.join(checked.absPath, ".ai-team");
      fs.mkdirSync(dbDir, { recursive: true });
      const nextStore = new TeamStore(path.join(dbDir, "team.db"));
      if (this.ownsStore && typeof this.activeStore.close === "function") {
        try {
          this.activeStore.close();
        } catch {}
      }
      this.activeRepo = checked.absPath;
      this.activeStore = nextStore;
      this.ownsStore = true;
      if (this.deps) {
        this.activeEngine = new OrchestratorEngine(
          this.toolRoot,
          this.deps.squads,
          this.deps.models,
          this.activeStore
        );
      }
    }
    return { ok: true, current: this.current };
  }

  close(): void {
    if (this.ownsStore && typeof this.activeStore.close === "function") {
      try {
        this.activeStore.close();
      } catch {}
      this.ownsStore = false;
    }
  }
}
