import { z } from "zod";

export const SquadIdSchema = z.enum(["orchestrator", "product", "design", "data", "engineering", "qa"]);
export type SquadId = z.infer<typeof SquadIdSchema>;

export const ArtifactKindSchema = z.enum([
  "spec",
  "design_spec",
  "data_report",
  "adr",
  "review",
  "test_plan",
  "patch_plan",
]);
export type ArtifactKind = z.infer<typeof ArtifactKindSchema>;

export const HandoffStatusSchema = z.enum([
  "completed",
  "needs_revision",
  "blocked",
  "awaiting_approval",
]);
export type HandoffStatus = z.infer<typeof HandoffStatusSchema>;

export const NextSquadSchema = z.enum([
  "product",
  "design",
  "data",
  "engineering",
  "qa",
  "human",
  "done",
]);
export type NextSquad = z.infer<typeof NextSquadSchema>;

export const HandoffSchema = z
  .object({
    schemaVersion: z.literal("1"),
    taskId: z.string().min(1),
    squad: SquadIdSchema,
    status: HandoffStatusSchema,
    summary: z.string().min(1),
    artifacts: z.array(
      z
        .object({
          path: z.string().min(1),
          kind: ArtifactKindSchema,
        })
        .strict()
    ),
    assumptions: z.array(z.string()),
    blockers: z.array(z.string()),
    nextSquad: NextSquadSchema,
  })
  .strict();

export type Handoff = z.infer<typeof HandoffSchema>;

export const HandoffJsonSchema: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  required: [
    "schemaVersion",
    "taskId",
    "squad",
    "status",
    "summary",
    "artifacts",
    "assumptions",
    "blockers",
    "nextSquad",
  ],
  properties: {
    schemaVersion: { type: "string", enum: ["1"] },
    taskId: { type: "string" },
    squad: { type: "string", enum: ["orchestrator", "product", "design", "data", "engineering", "qa"] },
    status: { type: "string", enum: ["completed", "needs_revision", "blocked", "awaiting_approval"] },
    summary: { type: "string" },
    artifacts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["path", "kind"],
        properties: {
          path: { type: "string" },
          kind: {
            type: "string",
            enum: ["spec", "design_spec", "data_report", "adr", "review", "test_plan", "patch_plan"],
          },
        },
      },
    },
    assumptions: { type: "array", items: { type: "string" } },
    blockers: { type: "array", items: { type: "string" } },
    nextSquad: { type: "string", enum: ["product", "design", "data", "engineering", "qa", "human", "done"] },
  },
};

export function parseHandoffJson(raw: string): Handoff {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");
  return HandoffSchema.parse(JSON.parse(cleaned));
}
