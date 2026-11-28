import { generateObject, type LanguageModelV1 } from "ai";
import {
  clarificationRoundSchema,
  projectBlueprintSchema,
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
import { createByokModel, type ByokCredentials } from "./providers";

export interface GeneratedWorkflowResult {
  blueprint: ProjectBlueprint;
  bundle: GeneratedBundle;
  validation: ValidationReport;
}

/**
 * Normalizes a model-generated blueprint to guarantee compulsory skills,
 * safe kebab-case slugs, and exact caller-selected profile/targets before
 * Stage B rendering and Stage C validation.
 */
export function normalizeBlueprint(
  raw: ProjectBlueprint,
  enforce?: {
    builderProfile?: BuilderProfileId;
    agentTargets?: readonly AgentTargetId[];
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
  }

  return projectBlueprintSchema.parse(normalized);
}

export async function analyzeSpecification(params: {
  credentials?: ByokCredentials;
  modelOverride?: LanguageModelV1;
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  roundNumber: 1 | 2;
  previousAnswers?: readonly ClarificationAnswer[];
}): Promise<ClarificationRound> {
  const model =
    params.modelOverride ??
    createByokModel(
      params.credentials ??
        (() => {
          throw new Error("Either credentials or modelOverride is required.");
        })(),
    );

  const { system, prompt } = buildAnalyzeSpecPrompt({
    specText: params.specText,
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
    roundNumber: params.roundNumber,
    previousAnswers: params.previousAnswers,
  });

  const { object } = await generateObject({
    model,
    schema: clarificationRoundSchema,
    system,
    prompt,
    temperature: 0.2,
  });

  return clarificationRoundSchema.parse(object);
}

export async function generateProjectBlueprint(params: {
  credentials?: ByokCredentials;
  modelOverride?: LanguageModelV1;
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  clarificationAnswers: readonly ClarificationAnswer[];
}): Promise<GeneratedWorkflowResult> {
  const model =
    params.modelOverride ??
    createByokModel(
      params.credentials ??
        (() => {
          throw new Error("Either credentials or modelOverride is required.");
        })(),
    );

  const { system, prompt } = buildGenerateBlueprintPrompt({
    specText: params.specText,
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
    clarificationAnswers: params.clarificationAnswers,
  });

  const { object } = await generateObject({
    model,
    schema: projectBlueprintSchema,
    system,
    prompt,
    temperature: 0.2,
  });

  const blueprint = normalizeBlueprint(object, {
    builderProfile: params.builderProfile,
    agentTargets: params.agentTargets,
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
  const model =
    params.modelOverride ??
    createByokModel(
      params.credentials ??
        (() => {
          throw new Error("Either credentials or modelOverride is required.");
        })(),
    );

  const { system, prompt } = buildQuickTweakPrompt({
    currentBlueprint: params.currentBlueprint,
    tweakRequest: params.tweakRequest,
  });

  const { object } = await generateObject({
    model,
    schema: projectBlueprintSchema,
    system,
    prompt,
    temperature: 0.2,
  });

  const blueprint = normalizeBlueprint(object);
  const bundle = renderProjectBundle(blueprint);
  const validation = validateGeneratedBundle(bundle);

  return { blueprint, bundle, validation };
}
