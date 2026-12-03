import { generateObject, type LanguageModelV1 } from "ai";
import {
  clarificationRoundSchema,
  projectBlueprintSchema,
  resolveStackSurface,
  slugifyProjectName,
  UNIVERSAL_COMPANION_SKILLS,
  type AgentTargetId,
  type BuilderProfileId,
  type ClarificationRound,
  type ProjectBlueprint,
} from "@/domain";
import {
  renderProjectBundle,
  validateGeneratedBundle,
  type GeneratedBundle,
  type ValidationReport,
} from "@/engine";
import {
  buildAnalyzeSpecPrompt,
  buildGenerateBlueprintPrompt,
  buildQuickTweakPrompt,
  type ClarificationAnswer,
} from "./prompts";
import {
  runWithAutoModelFallback,
  type ByokCredentials,
} from "./providers";

export interface GeneratedWorkflowResult {
  blueprint: ProjectBlueprint;
  bundle: GeneratedBundle;
  validation: ValidationReport;
}

/**
 * Parses a newline-delimited list of design inspiration URLs or style notes
 * into a clean, deduplicated array capped at 8 entries.
 */
export function parseInspirationSources(
  input?: string | readonly string[] | null,
): string[] {
  if (!input) {
    return [];
  }
  const rawList = Array.isArray(input)
    ? input
    : String(input).split(/\r?\n/);

  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const rawItem of rawList) {
    const trimmed = rawItem.replace(/^[-*•\d.)\s]+/, "").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= 8) break;
  }

  return cleaned;
}

/**
 * Normalizes a model-generated blueprint to guarantee compulsory skills,
 * safe kebab-case slugs, resolved platform surface, preserved inspiration
 * sources, and exact caller-selected profile/targets before Stage B rendering.
 */
export function normalizeBlueprint(
  raw: ProjectBlueprint,
  enforce?: {
    builderProfile?: BuilderProfileId;
    agentTargets?: readonly AgentTargetId[];
    inspirationSources?: readonly string[];
  },
): ProjectBlueprint {
  const existingIds = new Set(
    raw.workflowConfig.companionSkills.map((s) => s.id.toLowerCase()),
  );
  const mergedSkills = [...raw.workflowConfig.companionSkills];

  for (const requiredSkill of UNIVERSAL_COMPANION_SKILLS) {
    if (!existingIds.has(requiredSkill.id)) {
      mergedSkills.unshift({ ...requiredSkill });
    }
  }

  const normalized: ProjectBlueprint = {
    ...raw,
    schemaVersion: "1.0",
    project: {
      ...raw.project,
      slug: slugifyProjectName(raw.project.slug || raw.project.name),
    },
    stack: {
      ...raw.stack,
      surface: resolveStackSurface(raw.stack),
    },
    builderProfile: enforce?.builderProfile ?? raw.builderProfile,
    agentTargets: enforce?.agentTargets
      ? Array.from(new Set(enforce.agentTargets))
      : Array.from(new Set(raw.agentTargets)),
    workflowConfig: {
      ...raw.workflowConfig,
      graphifyMode: "ast-zero-credit",
      requireAntiFalsificationAudit: true,
      companionSkills: mergedSkills,
    },
  };

  if (!normalized.stack.hasUi && normalized.ui) {
    delete normalized.ui;
  } else if (normalized.stack.hasUi && normalized.ui) {
    const mergedInspiration = parseInspirationSources([
      ...(enforce?.inspirationSources ?? []),
      ...(normalized.ui.inspirationSources ?? []),
    ]);
    if (mergedInspiration.length > 0) {
      normalized.ui = {
        ...normalized.ui,
        inspirationSources: mergedInspiration,
      };
    }
  }

  return projectBlueprintSchema.parse(normalized);
}

async function executeWithModel<T>(
  params: { credentials?: ByokCredentials; modelOverride?: LanguageModelV1 },
  executor: (model: LanguageModelV1, abortSignal?: AbortSignal) => Promise<T>,
  attemptTimeoutMs = 20_000,
): Promise<T> {
  if (params.modelOverride) {
    return executor(params.modelOverride);
  }
  if (!params.credentials) {
    throw new Error("Either credentials or modelOverride is required.");
  }
  return runWithAutoModelFallback(
    params.credentials,
    (model, _modelId, abortSignal) => executor(model, abortSignal),
    { attemptTimeoutMs, maxCandidates: 3 },
  );
}

export async function analyzeSpecification(params: {
  credentials?: ByokCredentials;
  modelOverride?: LanguageModelV1;
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  roundNumber: 1 | 2;
  previousAnswers?: readonly ClarificationAnswer[];
  inspirationSources?: readonly string[];
}): Promise<ClarificationRound> {
  const { system, prompt } = buildAnalyzeSpecPrompt({
    specText: params.specText,
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
    roundNumber: params.roundNumber,
    previousAnswers: params.previousAnswers,
    inspirationSources: params.inspirationSources,
  });

  const { object } = await executeWithModel(
    params,
    (model, abortSignal) =>
      generateObject({
        model,
        schema: clarificationRoundSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
      }),
    16_000,
  );

  return clarificationRoundSchema.parse({
    ...object,
    roundNumber: params.roundNumber,
  });
}

export async function generateProjectBlueprint(params: {
  credentials?: ByokCredentials;
  modelOverride?: LanguageModelV1;
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  clarificationAnswers: readonly ClarificationAnswer[];
  inspirationSources?: readonly string[];
}): Promise<GeneratedWorkflowResult> {
  const parsedInspiration = parseInspirationSources(params.inspirationSources);

  const { system, prompt } = buildGenerateBlueprintPrompt({
    specText: params.specText,
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
    clarificationAnswers: params.clarificationAnswers,
    inspirationSources: parsedInspiration,
  });

  const { object } = await executeWithModel(
    params,
    (model, abortSignal) =>
      generateObject({
        model,
        schema: projectBlueprintSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
      }),
    24_000,
  );

  const blueprint = normalizeBlueprint(object, {
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
    inspirationSources: parsedInspiration,
  });
  const bundle = renderProjectBundle(blueprint);
  const validation = validateGeneratedBundle(bundle);

  return { blueprint, bundle, validation };
}

export async function tweakProjectBlueprint(params: {
  credentials?: ByokCredentials;
  modelOverride?: LanguageModelV1;
  currentBlueprint: ProjectBlueprint;
  tweakRequest: string;
}): Promise<GeneratedWorkflowResult> {
  const { system, prompt } = buildQuickTweakPrompt({
    currentBlueprint: params.currentBlueprint,
    tweakRequest: params.tweakRequest,
  });

  const { object } = await executeWithModel(
    params,
    (model, abortSignal) =>
      generateObject({
        model,
        schema: projectBlueprintSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
      }),
    24_000,
  );

  const blueprint = normalizeBlueprint(object);
  const bundle = renderProjectBundle(blueprint);
  const validation = validateGeneratedBundle(bundle);

  return { blueprint, bundle, validation };
}
