import { GoogleGenAI } from "@google/genai";
import { HandoffJsonSchema } from "../contracts/handoff.js";
import type { ModelAdapter, ModelRequest, ModelResponse } from "./types.js";

export function isRateLimitOrTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|fetch failed|ETIMEDOUT/i.test(msg);
}

export class GeminiFreeAdapter implements ModelAdapter {
  private readonly client: GoogleGenAI;
  private readonly maxBackoffRetries: number;
  private readonly baseBackoffMs: number;

  constructor(options: { apiKey?: string; maxBackoffRetries?: number; baseBackoffMs?: number } = {}) {
    const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_free_tier_api_key_here") {
      throw new Error(
        "Missing GEMINI_API_KEY. Put a non-billing Google AI Studio key in .env for --mode free, or use --mode manual."
      );
    }
    this.client = new GoogleGenAI({ apiKey });
    this.maxBackoffRetries = options.maxBackoffRetries ?? 3;
    this.baseBackoffMs = options.baseBackoffMs ?? 1500;
  }

  async generateHandoff(req: ModelRequest): Promise<ModelResponse> {
    let attempt = 0;
    while (true) {
      const start = Date.now();
      try {
        const res = (await this.client.models.generateContent({
          model: req.model,
          contents: req.prompt,
          config: {
            systemInstruction: req.systemInstruction,
            maxOutputTokens: req.maxOutputTokens,
            responseMimeType: "application/json",
            responseJsonSchema: HandoffJsonSchema,
          },
        })) as {
          text?: string;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        return {
          rawText: res.text ?? "",
          inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: res.usageMetadata?.candidatesTokenCount ?? 0,
          modelUsed: req.model,
          durationMs: Date.now() - start,
        };
      } catch (err) {
        if (attempt < this.maxBackoffRetries && isRateLimitOrTransient(err)) {
          const delayMs = this.baseBackoffMs * Math.pow(2, attempt);
          attempt += 1;
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }
        throw err;
      }
    }
  }
}
