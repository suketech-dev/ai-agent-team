import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { ArtifactKindSchema, NextSquadSchema, SquadIdSchema } from "./contracts/handoff.js";

const SquadDefSchema = z.object({
  role: z.string().min(1),
  skillFile: z.string().min(1),
  skills: z.array(z.string()),
  artifactKind: ArtifactKindSchema,
  nextDefault: NextSquadSchema,
});

const RouteDefSchema = z.object({
  primary: z.string().min(1),
  fallback: z.string().min(1).nullable(),
});

export const SquadsConfigSchema = z.object({
  version: z.string(),
  activeSquads: z.array(SquadIdSchema),
  presets: z.record(z.string(), z.array(SquadIdSchema).min(1)),
  squads: z.object({
    orchestrator: SquadDefSchema,
    product: SquadDefSchema,
    design: SquadDefSchema,
    data: SquadDefSchema,
    engineering: SquadDefSchema,
    qa: SquadDefSchema,
  }),
  security: z.object({
    maxFileBytes: z.number().positive(),
    maxTotalBytes: z.number().positive(),
    denyPatterns: z.array(z.string()),
  }),
});

export const ModelsConfigSchema = z.object({
  version: z.string(),
  defaultMode: z.enum(["free", "manual"]),
  maxValidationRetries: z.number().int().min(0).max(5),
  maxBackoffRetries: z.number().int().min(0).max(5),
  baseBackoffMs: z.number().int().min(100),
  maxOutputTokens: z.number().int().min(256),
  routes: z.object({
    orchestrator: RouteDefSchema,
    product: RouteDefSchema,
    design: RouteDefSchema,
    data: RouteDefSchema,
    engineering: RouteDefSchema,
    qa: RouteDefSchema,
  }),
});

export type SquadsConfig = z.infer<typeof SquadsConfigSchema>;
export type ModelsConfig = z.infer<typeof ModelsConfigSchema>;

export function loadConfigs(rootDir: string = process.cwd()): {
  squads: SquadsConfig;
  models: ModelsConfig;
} {
  const squadsRaw = fs.readFileSync(path.join(rootDir, "config/squads.yaml"), "utf8");
  const modelsRaw = fs.readFileSync(path.join(rootDir, "config/models.yaml"), "utf8");
  return {
    squads: SquadsConfigSchema.parse(parseYaml(squadsRaw)),
    models: ModelsConfigSchema.parse(parseYaml(modelsRaw)),
  };
}
