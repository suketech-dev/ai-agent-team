import { GoogleGenAI } from "@google/genai";
import { HandoffJsonSchema } from "../contracts/handoff.js";
import type { ModelAdapter, ModelRequest, ModelResponse } from "./types.js";

export function isRateLimitOrTransient(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|503|UNAVAILABLE|fetch failed|ETIMEDOUT|TIMEOUT/i.test(msg);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Request TIMEOUT after ${ms}ms`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

export class GeminiFreeAdapter implements ModelAdapter {
  private readonly client: GoogleGenAI;
  private readonly maxBackoffRetries: number;
  private readonly baseBackoffMs: number;
  private readonly timeoutMs: number;

  constructor(
    options: { apiKey?: string; maxBackoffRetries?: number; baseBackoffMs?: number; timeoutMs?: number } = {}
  ) {
    const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "your_free_tier_api_key_here") {
      throw new Error(
        "Missing GEMINI_API_KEY. Put a non-billing Google AI Studio key in .env for --mode free, or use --mode manual."
      );
    }
    this.client = new GoogleGenAI({ apiKey });
    this.maxBackoffRetries = options.maxBackoffRetries ?? 3;
    this.baseBackoffMs = options.baseBackoffMs ?? 1500;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async generateHandoff(req: ModelRequest): Promise<ModelResponse> {
    let attempt = 0;
    while (true) {
      const start = Date.now();
      console.log(`[${req.squad}] calling ${req.model} (attempt ${attempt + 1})...`);
      try {
        const res = (await withTimeout(
          this.client.models.generateContent({
            model: req.model,
            contents: req.prompt,
            config: {
              systemInstruction: req.systemInstruction,
              maxOutputTokens: req.maxOutputTokens,
              responseMimeType: "application/json",
              responseJsonSchema: HandoffJsonSchema,
            },
          }),
          this.timeoutMs
        )) as {
          text?: string;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        const durationMs = Date.now() - start;
        console.log(`[${req.squad}] received response in ${durationMs}ms`);
        return {
          rawText: res.text ?? "",
          inputTokens: res.usageMetadata?.promptTokenCount ?? 0,
          outputTokens: res.usageMetadata?.candidatesTokenCount ?? 0,
          modelUsed: req.model,
          durationMs,
        };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        if (attempt < this.maxBackoffRetries && isRateLimitOrTransient(err)) {
          const delayMs = this.baseBackoffMs * Math.pow(2, attempt);
          console.log(`[${req.squad}] transient error (${errMsg.slice(0, 80)}), retrying in ${delayMs}ms...`);
          attempt += 1;
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }
        throw err;
      }
    }
  }
}
