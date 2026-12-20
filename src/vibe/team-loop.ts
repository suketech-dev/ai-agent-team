import { randomUUID } from "node:crypto";
import { GoogleGenAI, type Content, type FunctionDeclaration } from "@google/genai";
import { runStagedAutoVerify } from "./auto-verify.js";
import { loadRepoSkills, pickSkillsPrompt } from "./skills-loader.js";
import fs from "node:fs";
import path from "node:path";
import { isBinaryBuffer, resolveSafeRepoPath } from "../adapters/path-guard.js";
import {
  VIBE_TOOL_DECLARATIONS,
  executeVibeTool,
  type StagedEdit,
  type VibeEvent,
} from "./tools.js";
import type { VibeRunResult } from "./tools.js";

const READ_ONLY_TOOLS: FunctionDeclaration[] = VIBE_TOOL_DECLARATIONS.filter(
  (t) => t.name === "list_files" || t.name === "search_code" || t.name === "read_file"
);

const WRITE_TOOLS: FunctionDeclaration[] = VIBE_TOOL_DECLARATIONS;
const CALL_TIMEOUT_MS = 45_000;
const ESM_RULE =
  'This repo uses ESM ("type": "module"). ALWAYS include .js extensions on relative TypeScript imports (e.g. import { x } from "../src/utils/foo.js").';

function withTimeout<T>(promise: Promise<T>, ms: number, label: string, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Run cancelled by user"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("Run cancelled by user"));
    };
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      reject(new Error(`${label} timed out after ${ms / 1000}s`));
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (v) => { cleanup(); resolve(v); },
      (e) => { cleanup(); reject(e); }
    );
  });
}

async function runRoleAgent(params: {
  ai: GoogleGenAI;
  model: string;
  role: string;
  systemInstruction: string;
  userPrompt: string;
  tools: FunctionDeclaration[];
  repoRoot: string;
  staged: Map<string, StagedEdit>;
  sessionId: string;
  maxSteps: number;
  signal?: AbortSignal;
  onEvent: (ev: VibeEvent) => void;
}): Promise<string> {
  const started = Date.now();
  const emitWithSession = (ev: VibeEvent) => params.onEvent({ ...ev, sessionId: params.sessionId });

  emitWithSession({ type: "status", message: `[${params.role}] started (${params.model})` });
  const contents: Content[] = [{ role: "user", parts: [{ text: params.userPrompt }] }];

  for (let step = 0; step < params.maxSteps; step++) {
    if (params.signal?.aborted) throw new Error("Run cancelled by user");

    const res = await withTimeout(
      params.ai.models.generateContent({
        model: params.model,
        contents,
        config: {
          systemInstruction: params.systemInstruction,
          maxOutputTokens: 2048,
          tools: [{ functionDeclarations: params.tools }],
        },
      }),
      CALL_TIMEOUT_MS,
      `${params.role} step ${step + 1}`,
      params.signal
    );

    const candidateContent = res.candidates?.[0]?.content;
    if (candidateContent) contents.push(candidateContent);

    const calls = res.functionCalls ?? [];
    if (calls.length === 0) {
      const sec = ((Date.now() - started) / 1000).toFixed(1);
      emitWithSession({ type: "status", message: `[${params.role}] done in ${sec}s` });
      return (res.text ?? "").trim();
    }

    const responseParts = [];
    for (const call of calls) {
      const toolName = call.name ?? "";
      const args = (call.args ?? {}) as Record<string, unknown>;
      emitWithSession({
        type: "tool_call",
        tool: `${params.role}:${toolName}`,
        args: toolName === "propose_edit" ? { path: args.path, reason: args.reason } : args,
      });
      const allowedTools = new Set(params.tools.map((t) => t.name));
      const result = allowedTools.has(toolName)
        ? executeVibeTool(
            params.repoRoot,
            params.staged,
            toolName,
            args,
            emitWithSession
          )
        : { error: `Tool "${toolName}" is not permitted for role "${params.role}"` };
      responseParts.push({ functionResponse: { name: toolName, response: result } });
    }
    contents.push({ role: "user", parts: responseParts });
  }

  const sec = ((Date.now() - started) / 1000).toFixed(1);
  emitWithSession({
    type: "status",
    message: `[${params.role}] stopped at max steps (${params.maxSteps}) in ${sec}s`,
  });
  return `[${params.role}] reached max steps.`;
}

function summarizeStagedDiffs(staged: Map<string, StagedEdit>): string {
  if (staged.size === 0) return "No staged edits yet.";
  const chunks: string[] = [];
  for (const edit of staged.values()) {
    chunks.push(`### ${edit.path} (${edit.action}) - ${edit.reason}\n${edit.diff.slice(0, 3_000)}`);
  }
  return chunks.join("\n\n");
}

export async function runVibeTeamLoop(params: {
  repoRoot: string;
  prompt: string;
  mode?: "fast" | "team";
  apiKey?: string;
  signal?: AbortSignal;
  onEvent: (ev: VibeEvent) => void;
}): Promise<VibeRunResult> {
  const apiKey = params.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "your_free_tier_api_key_here") {
    throw new Error("Missing GEMINI_API_KEY in .env");
  }

  const builderModel = process.env.VIBE_MODEL ?? "gemini-3.8-flash";
  const fastModel = process.env.VIBE_FAST_MODEL ?? "gemini-3.5-flash-lite";
  const mode = params.mode ?? (process.env.VIBE_MODE === "fast" ? "fast" : "team");
  const sessionId = randomUUID().slice(0, 8);
  const ai = new GoogleGenAI({ apiKey });
  const staged = new Map<string, StagedEdit>();

const MAX_MENTION_FILES = 6;
const MAX_MENTION_CHARS = 8_000;

function loadRepoAgentsContext(repoRoot: string): string {
  const resolved = resolveSafeRepoPath(repoRoot, "AGENTS.md");
  if (!resolved.ok || !fs.existsSync(resolved.absPath)) return "";
  try {
    const st = fs.statSync(resolved.absPath);
    if (!st.isFile() || st.size > 32_000) return "";
    const buf = fs.readFileSync(resolved.absPath);
    if (isBinaryBuffer(buf)) return "";
    return buf.toString("utf8").trim();
  } catch {
    return "";
  }
}

function buildMentionedFilesContext(repoRoot: string, rawPrompt: string): string {
  const matches = rawPrompt.match(/(?:^|\s)@([A-Za-z0-9_./-]+)/g) ?? [];
  const seen = new Set<string>();
  const sections: string[] = [];

  for (const raw of matches) {
    const rel = raw.trim().replace(/^@/, "");
    if (!rel || seen.has(rel)) continue;
    seen.add(rel);
    if (sections.length >= MAX_MENTION_FILES) break;

    const resolved = resolveSafeRepoPath(repoRoot, rel);
    if (!resolved.ok || !fs.existsSync(resolved.absPath)) continue;
    try {
      const st = fs.statSync(resolved.absPath);
      if (!st.isFile() || st.size > 200_000) continue;
      const buf = fs.readFileSync(resolved.absPath);
      if (isBinaryBuffer(buf)) continue;
      const text = buf.toString("utf8");
      const clipped = text.length > MAX_MENTION_CHARS
        ? text.slice(0, MAX_MENTION_CHARS) + "\n... (truncated)"
        : text;
      sections.push(`--- @${path.posix.normalize(resolved.relPosix)} ---\n${clipped}`);
    } catch {
      // skip unreadable files
    }
  }

  return sections.length ? `Attached @file context:\n\n${sections.join("\n\n")}` : "";
}

  const skills = loadRepoSkills(params.repoRoot);
  const agentsContext = loadRepoAgentsContext(params.repoRoot);
  const mentionedContext = buildMentionedFilesContext(params.repoRoot, params.prompt);
  const repoContextBlock = [
    agentsContext ? `Project rules (AGENTS.md):\n${agentsContext}` : "",
    mentionedContext,
  ].filter(Boolean).join("\n\n");
  const effectivePrompt = repoContextBlock
    ? `${params.prompt}\n\n${repoContextBlock}`
    : params.prompt;
  const totalStart = Date.now();

  params.onEvent({
    type: "status",
    sessionId,
    message: `Mode: ${mode} | Builder: ${builderModel} | Fast: ${fastModel} | Skills: ${skills.size}`,
  });

  const builderSkills = pickSkillsPrompt(skills, ["senior", "fullstack", "design", "engineer"], 2_500);

  if (mode === "fast") {
    const notes = await runRoleAgent({
      ai,
      model: builderModel,
      role: "builder",
      systemInstruction: [
        "You are a fast, concise Senior TypeScript/Node.js coding agent (Review-First mode).",
        ESM_RULE,
        "Inspect only the necessary files, then call propose_edit.",
        "Never claim files are written to disk.",
        builderSkills,
      ].join("\n\n"),
      userPrompt: effectivePrompt,
      tools: WRITE_TOOLS,
      repoRoot: params.repoRoot,
      staged,
      sessionId,
      maxSteps: 5,
      signal: params.signal,
      onEvent: params.onEvent,
    });
    const stagedEdits = Array.from(staged.values());
    const sec = ((Date.now() - totalStart) / 1000).toFixed(1);
    const summary = `[Fast Builder - ${sec}s]\n${notes}\n\nReady: ${stagedEdits.length} staged edit(s).`;
    params.onEvent({ type: "message", sessionId, message: summary });
    params.onEvent({ type: "done", sessionId, message: `${stagedEdits.length} staged edit(s) in ${sec}s` });
    return { sessionId, model: builderModel, summary, stagedEdits };
  }

  const architectSkills = pickSkillsPrompt(skills, ["architect", "system-design", "spec", "product"], 2_000);
  const reviewerSkills = pickSkillsPrompt(skills, ["review", "security", "accessib", "debug"], 2_000);
  const qaSkills = pickSkillsPrompt(skills, ["test", "qa"], 1_500);

  const plan = await runRoleAgent({
    ai,
    model: fastModel,
    role: "architect",
    systemInstruction: [
      "You are the Architect. Output a brief bullet plan (files to edit/create and key logic). Be concise.",
      ESM_RULE,
      architectSkills,
    ].join("\n\n"),
    userPrompt: effectivePrompt,
    tools: READ_ONLY_TOOLS,
    repoRoot: params.repoRoot,
    staged,
    sessionId,
    maxSteps: 3,
    signal: params.signal,
    onEvent: params.onEvent,
  });

  const buildNotes = await runRoleAgent({
    ai,
    model: builderModel,
    role: "builder",
    systemInstruction: [
      "You are the Builder (Review-First). Follow the plan and prefer edit_file for targeted changes to existing files and use propose_edit for new files or full rewrites.",
      ESM_RULE,
      "Do not claim files are saved to disk.",
      builderSkills,
    ].join("\n\n"),
    userPrompt: `Task:\n${effectivePrompt}\n\nPlan:\n${plan}`,
    tools: WRITE_TOOLS,
    repoRoot: params.repoRoot,
    staged,
    sessionId,
    maxSteps: 5,
    signal: params.signal,
    onEvent: params.onEvent,
  });

  let verifyNote = "";
  const maxTeamVerifyRetries = 2;
  for (let attempt = 0; attempt <= maxTeamVerifyRetries; attempt++) {
    if (params.signal?.aborted) throw new Error("Run cancelled by user");
    if (staged.size === 0) break;
    params.onEvent({ type: "status", sessionId, message: `Auto-verifying staged edits (attempt ${attempt + 1})...` });
    const verify = await runStagedAutoVerify({ repoRoot: params.repoRoot, staged });
    if (!verify || verify.passed) {
      if (verify?.passed) verifyNote = `Auto-verify passed (${verify.command}, ${verify.durationMs}ms).`;
      break;
    }
    if (attempt === maxTeamVerifyRetries) {
      verifyNote = `Auto-verify failed (${verify.command}):\n${verify.output}`;
      break;
    }
    params.onEvent({ type: "status", sessionId, message: `Auto-verify failed; retrying Builder (${attempt + 1}/${maxTeamVerifyRetries})...` });
    const retryRes = await runRoleAgent({
      ai: ai,
      tools: VIBE_TOOL_DECLARATIONS,
      sessionId,
      maxSteps: 6,
role: "Builder",
      model: builderModel,
      systemInstruction: [
        "You are the Builder (Review-First). Fix the verification errors using edit_file or propose_edit.",
        pickSkillsPrompt(skills, ["senior", "fullstack", "design", "engineer"], 2_500),
      ].join("\n\n"),
      userPrompt: `Task:\n${effectivePrompt}\n\nPlan:\n${plan}\n\nCurrent diffs:\n${summarizeStagedDiffs(staged)}\n\nVerification error (${verify.command}):\n${verify.output}`,
      repoRoot: params.repoRoot,
      staged,
      signal: params.signal,
      onEvent: params.onEvent,
    });
    verifyNote = `Retry ${attempt + 1}: ${retryRes}`;
  }
  const diffText = [summarizeStagedDiffs(staged), verifyNote].filter(Boolean).join("\n\n");
  const [reviewRes, qaRes] = await Promise.allSettled([
    runRoleAgent({
      ai,
      model: fastModel,
      role: "reviewer",
      systemInstruction: [
        "Review these staged diffs concisely. Check that relative TypeScript imports include .js extensions (ESM).",
        "Start with VERDICT: APPROVED or VERDICT: NEEDS_FIX.",
        reviewerSkills,
      ].join("\n\n"),
      userPrompt: `Task:\n${effectivePrompt}\n\nDiffs:\n${diffText}`,
      tools: READ_ONLY_TOOLS,
      repoRoot: params.repoRoot,
      staged,
      sessionId,
      maxSteps: 2,
      signal: params.signal,
      onEvent: params.onEvent,
    }),
    runRoleAgent({
      ai,
      model: fastModel,
      role: "qa",
      systemInstruction: [
        "Write a concise 3-bullet verification checklist for these staged diffs (do not call write tools).",
        qaSkills,
      ].join("\n\n"),
      userPrompt: `Task:\n${effectivePrompt}\n\nDiffs:\n${diffText}`,
      tools: READ_ONLY_TOOLS,
      repoRoot: params.repoRoot,
      staged,
      sessionId,
      maxSteps: 2,
      signal: params.signal,
      onEvent: params.onEvent,
    }),
  ]);
  const review = reviewRes.status === "fulfilled"
    ? reviewRes.value
    : `[Reviewer skipped: ${reviewRes.reason instanceof Error ? reviewRes.reason.message : String(reviewRes.reason)}]`;
  const qaNotes = qaRes.status === "fulfilled"
    ? qaRes.value
    : `[QA skipped: ${qaRes.reason instanceof Error ? qaRes.reason.message : String(qaRes.reason)}]`;

  const stagedEdits = Array.from(staged.values());
  const sec = ((Date.now() - totalStart) / 1000).toFixed(1);
  const summary = [
    `[Architect]\n${plan}`,
    `\n[Builder]\n${buildNotes}`,
    `\n[Reviewer]\n${review}`,
    `\n[QA Checklist]\n${qaNotes}`,
    `\nDone in ${sec}s — ${stagedEdits.length} staged edit(s). Click Accept All to write.`,
  ].join("\n");

  params.onEvent({ type: "message", sessionId, message: summary });
  params.onEvent({ type: "done", sessionId, message: `${stagedEdits.length} staged edit(s) in ${sec}s` });
  return { sessionId, model: `${builderModel} + ${fastModel}`, summary, stagedEdits };
}
