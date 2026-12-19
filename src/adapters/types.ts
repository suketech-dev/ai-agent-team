import type { SquadId } from "../contracts/handoff.js";

export interface ModelRequest {
  runId: string;
  squad: SquadId;
  model: string;
  systemInstruction: string;
  prompt: string;
  maxOutputTokens: number;
}

export interface ModelResponse {
  rawText: string;
  inputTokens: number;
  outputTokens: number;
  modelUsed: string;
  durationMs: number;
}

export interface ModelAdapter {
  generateHandoff(req: ModelRequest): Promise<ModelResponse>;
}
