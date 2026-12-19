import http from "node:http";
import { z } from "zod";
import { ALLOWED_VERIFY_ACTIONS } from "../adapters/command-runner.js";
import type { CodePatch } from "../contracts/handoff.js";

export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
} as const;

export const SaveFileBodySchema = z
  .object({
    path: z.string().trim().min(1).max(1000),
    content: z.string(),
  })
  .strict();

export const CreateFileBodySchema = z
  .object({
    path: z.string().trim().min(1).max(300),
    content: z.string().optional().default(""),
  })
  .strict();

export const RenameFileBodySchema = z
  .object({
    fromPath: z.string().trim().min(1).max(300),
    toPath: z.string().trim().min(1).max(300),
  })
  .strict();

export const GitCommitBodySchema = z
  .object({
    message: z.string().trim().min(1).max(200),
    files: z.array(z.string().trim().min(1).max(300)).max(200).optional(),
  })
  .strict();

export const SwitchProjectBodySchema = z
  .object({
    path: z.string().trim().min(1).max(1000),
  })
  .strict();

export const VerifyBodySchema = z
  .object({
    action: z.enum(ALLOWED_VERIFY_ACTIONS),
  })
  .strict();

export const ApproveBodySchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    note: z.string().max(500).optional(),
  })
  .strict();

export const CreateRunBodySchema = z
  .object({
    goal: z.string().trim().min(1).max(4000),
    preset: z.string().min(1).default("core"),
    mode: z.enum(["free", "manual"]).default("free"),
    focusFiles: z.array(z.string().min(1)).max(20).default([]),
  })
  .strict();

export function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    ...SECURITY_HEADERS,
  };
  if (status === 413) {
    headers["Connection"] = "close";
  }
  res.writeHead(status, headers);
  res.end(body);
}

export function sendHtml(res: http.ServerResponse, html: string): void {
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    ...SECURITY_HEADERS,
  });
  res.end(html);
}

export function readBody(req: http.IncomingMessage, maxBytes = 16384): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks: Buffer[] = [];

    const failTooLarge = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      req.resume();
      reject(new Error("Payload too large"));
    };

    const contentLen = Number(req.headers["content-length"] ?? "0");
    if (Number.isFinite(contentLen) && contentLen > maxBytes) {
      failTooLarge();
      return;
    }

    req.on("data", (chunk: Buffer) => {
      if (settled) return;
      size += chunk.length;
      if (size > maxBytes) {
        failTooLarge();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function isAllowedLocalOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return true;
  try {
    const parsed = new URL(originHeader);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

export function extractRunPatches(detail: { steps: Array<Record<string, unknown>> }): CodePatch[] {
  let latest: CodePatch[] = [];
  for (const step of detail.steps) {
    let handoff = step["handoff"] as { patches?: unknown } | undefined;
    if (!handoff && typeof step["handoff_json"] === "string") {
      try {
        handoff = JSON.parse(step["handoff_json"]) as { patches?: unknown };
      } catch {
        handoff = undefined;
      }
    }
    if (handoff && Array.isArray(handoff.patches) && handoff.patches.length > 0) {
      latest = handoff.patches as CodePatch[];
    }
  }
  return latest;
}
