import type { StagedEdit } from "./tools.js";

export interface VibeRunResult {
  sessionId: string;
  model: string;
  summary: string;
  stagedEdits: StagedEdit[];
}
