import { generateObject, type LanguageModelV1 } from "ai";
import { z } from "zod";
import {
  agentTargetIdSchema,
  builderProfileIdSchema,
  clarificationRoundSchema,
  createBlueprintFromPreset,
  platformSurfaceSchema,
  projectBlueprintSchema,
  resolveStackSurface,
  slugifyProjectName,
  stackPresetIdSchema,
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

const llmString = z.string();

/**
 * Lenient LLM generation schema for ClarificationRound so minor model quirks
 * (e.g. 0 or 2 `recommended: true` flags) are healed in `normalizeClarificationRound`
 * rather than throwing `NoObjectGeneratedError`.
 */
const llmClarificationRoundSchema = z.object({
  roundNumber: z.number().optional(),
  summary: llmString,
  detectedDecisions: z.array(llmString).optional(),
  questions: z.array(
    z.object({
      id: llmString,
      topic: llmString,
      question: llmString,
      whyItMatters: llmString,
      options: z
        .array(
          z.object({
            id: llmString,
            label: llmString,
            description: llmString,
            recommended: z.boolean().optional(),
          }),
        )
        .min(2),
      allowCustomInput: z.boolean().optional(),
    }),
  ),
});

/**
 * Lenient LLM generation schema for ProjectBlueprint so non-kebab slugs,
 * omitted companion skills, or missing default arrays are healed cleanly by
 * `normalizeBlueprint` before strict `projectBlueprintSchema.parse()` runs.
 */
const llmProjectBlueprintSchema = z.object({
  schemaVersion: z.string().optional(),
  project: z.object({
    name: llmString,
    slug: z.string().optional(),
    tagline: llmString,
    overview: llmString,
    problemStatement: llmString,
    targetUsers: z
      .array(
        z.object({
          role: llmString,
          description: llmString,
          primaryGoals: z.array(llmString).min(1),
        }),
      )
      .min(1),
    coreWorkflows: z
      .array(
        z.object({
          name: llmString,
          trigger: llmString,
          steps: z.array(llmString).min(1),
          outcome: llmString,
          edgeCases: z.array(llmString).optional(),
          acceptanceChecks: z.array(llmString).optional(),
        }),
      )
      .min(1),
    businessRules: z.array(llmString).optional(),
    assumptionsAndUnknowns: z.array(llmString).optional(),
    inScope: z.array(llmString).optional(),
    nonGoals: z.array(llmString).optional(),
  }),
  builderProfile: builderProfileIdSchema.optional(),
  agentTargets: z.array(agentTargetIdSchema).optional(),
  stack: z.object({
    presetId: stackPresetIdSchema,
    surface: platformSurfaceSchema.optional(),
    hasUi: z.boolean(),
    language: llmString,
    framework: llmString,
    styling: z.string().optional(),
    database: llmString,
    auth: llmString,
    deployment: llmString,
    additionalServices: z.array(llmString).optional(),
    packages: z
      .array(
        z.object({
          name: llmString,
          purpose: llmString,
          officialDocsUrl: z.string().optional(),
        }),
      )
      .optional(),
  }),
  architecture: z.object({
    summary: llmString,
    architecturalStyle: z.string().optional(),
    workspaceAndAuthModel: z.string().optional(),
    folderStructure: z.array(llmString).optional(),
    systemBoundaries: z
      .array(
        z.object({
          name: llmString,
          responsibility: llmString,
          ownsData: z.array(llmString).optional(),
          forbiddenDependencies: z.array(llmString).optional(),
        }),
      )
      .min(1),
    dataModelEntities: z
      .array(
        z.object({
          name: llmString,
          description: llmString,
          keyFields: z.array(llmString).min(1),
          ownershipRule: llmString,
        }),
      )
      .optional(),
    securityInvariants: z.array(llmString).min(1),
    externalIntegrations: z
      .array(
        z.object({
          name: llmString,
          purpose: llmString,
          adapterBoundary: llmString,
        }),
      )
      .optional(),
  }),
  buildPlan: z.object({
    phases: z
      .array(
        z.object({
          id: llmString,
          title: llmString,
          dependsOn: z.array(llmString).optional(),
          goal: llmString,
          deliverables: z.array(llmString).min(1),
          acceptanceChecks: z.array(llmString).optional(),
          verificationGate: llmString,
        }),
      )
      .min(1),
  }),
  codeStandards: z.object({
    namingConventions: z.array(llmString).min(1),
    typingAndValidationRules: z.array(llmString).min(1),
    errorHandlingRules: z.array(llmString).min(1),
    testingRules: z.array(llmString).min(1),
    definitionOfDone: z.array(llmString).min(1),
    verificationCommands: z.object({
      install: llmString,
      dev: llmString,
      typecheck: z.string().nullable().optional(),
      lint: z.string().nullable().optional(),
      test: llmString,
      build: llmString,
    }),
  }),
  ui: z
    .object({
      designDirection: llmString.optional(),
      componentLibrary: llmString.optional(),
      tokens: z
        .object({
          primaryColor: llmString.optional(),
          neutralPalette: llmString.optional(),
          accentColor: llmString.optional(),
          fontSans: llmString.optional(),
          fontMono: llmString.optional(),
          radiusScale: llmString.optional(),
        })
        .optional(),
      interactionRules: z.array(llmString).optional(),
      responsiveBreakpoints: z.array(llmString).optional(),
      accessibilityRules: z.array(llmString).optional(),
      inspirationSources: z.array(llmString).optional(),
    })
    .optional()
    .nullable(),
  workflowConfig: z
    .object({
      graphifyMode: z.string().optional(),
      requireFreshSubagentReview: z.boolean().optional(),
      requireAntiFalsificationAudit: z.boolean().optional(),
      sharedContentionPaths: z.array(llmString).optional(),
      domainRiskChecks: z
        .array(
          z.object({
            area: llmString,
            failureMode: llmString,
            requiredCheck: llmString,
          }),
        )
        .optional(),
      companionSkills: z
        .array(
          z.object({
            id: llmString,
            name: llmString,
            installCommand: llmString,
            purpose: llmString,
            required: z.boolean().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  gitignoreExtras: z.array(llmString).optional(),
});

type RawLlmBlueprint = z.infer<typeof llmProjectBlueprintSchema>;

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
  const rawList = Array.isArray(input) ? input : String(input).split(/\r?\n/);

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

function nonEmptyList(
  items: readonly string[] | undefined,
  fallback: string,
): string[] {
  const cleaned = (items ?? []).map((s) => s.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : [fallback];
}

/**
 * Heals minor LLM output quirks in ClarificationRound (such as marking 0 or >1
 * options as recommended) before strict domain validation.
 */
export function normalizeClarificationRound(
  raw: z.infer<typeof llmClarificationRoundSchema>,
  roundNumber: 1 | 2,
): ClarificationRound {
  const normalizedQuestions = (raw.questions ?? [])
    .slice(0, 6)
    .filter((q) => (q.options?.length ?? 0) >= 2)
    .map((q, qIdx) => {
      const trimmedOptions = q.options.slice(0, 5).map((opt, oIdx) => ({
        id: opt.id.trim() || `opt-${qIdx + 1}-${oIdx + 1}`,
        label: opt.label.trim() || `Option ${oIdx + 1}`,
        description:
          opt.description.trim() || opt.label.trim() || "Select this option.",
        recommended: Boolean(opt.recommended),
      }));

      const firstRecIdx = trimmedOptions.findIndex((o) => o.recommended);
      const chosenRecIdx = firstRecIdx >= 0 ? firstRecIdx : 0;

      const exactOneRecommended = trimmedOptions.map((opt, idx) => ({
        ...opt,
        recommended: idx === chosenRecIdx,
      }));

      return {
        id: q.id.trim() || `q-${qIdx + 1}`,
        topic: q.topic.trim() || "Project Setup",
        question: q.question.trim() || "Which option fits your project best?",
        whyItMatters:
          q.whyItMatters.trim() ||
          "Shapes your generated project architecture and rules.",
        options: exactOneRecommended,
        allowCustomInput: q.allowCustomInput ?? true,
      };
    });

  return clarificationRoundSchema.parse({
    roundNumber,
    summary:
      raw.summary.trim() ||
      "Here are a few quick choices to tailor your project setup.",
    detectedDecisions: (raw.detectedDecisions ?? [])
      .map((d) => d.trim())
      .filter(Boolean),
    questions: normalizedQuestions,
  });
}

/**
 * Normalizes a model-generated blueprint to guarantee compulsory skills,
 * safe kebab-case slugs, resolved platform surface, valid UI defaults,
 * preserved inspiration sources, and exact caller-selected profile/targets.
 */
export function normalizeBlueprint(
  raw: RawLlmBlueprint | ProjectBlueprint,
  enforce?: {
    builderProfile?: BuilderProfileId;
    agentTargets?: readonly AgentTargetId[];
    inspirationSources?: readonly string[];
  },
): ProjectBlueprint {
  const rawSkills = (raw.workflowConfig?.companionSkills ?? []).map((s) => ({
    id: s.id.trim(),
    name: s.name.trim(),
    installCommand: s.installCommand.trim(),
    purpose: s.purpose.trim(),
    required: s.required ?? true,
  }));

  const existingIds = new Set(rawSkills.map((s) => s.id.toLowerCase()));
  const mergedSkills = [...rawSkills];

  for (const requiredSkill of UNIVERSAL_COMPANION_SKILLS) {
    if (!existingIds.has(requiredSkill.id)) {
      mergedSkills.unshift({ ...requiredSkill });
    }
  }

  const resolvedTargets = Array.from(
    new Set(
      enforce?.agentTargets && enforce.agentTargets.length > 0
        ? enforce.agentTargets
        : raw.agentTargets && raw.agentTargets.length > 0
          ? raw.agentTargets
          : (["vscode", "t3-code"] as AgentTargetId[]),
    ),
  );

  const fallbackUi = createBlueprintFromPreset({
    projectName: "App",
    tagline: "Application",
    overview: "Application",
    presetId: "nextjs-supabase",
    builderProfile: "first-time",
    agentTargets: ["t3-code"],
  }).ui!;
  const mergedInspiration = parseInspirationSources([
    ...(enforce?.inspirationSources ?? []),
    ...(raw.ui?.inspirationSources ?? []),
  ]);

  const resolvedUi = raw.stack.hasUi
    ? {
        designDirection:
          raw.ui?.designDirection?.trim() || fallbackUi.designDirection,
        componentLibrary:
          raw.ui?.componentLibrary?.trim() || fallbackUi.componentLibrary,
        tokens: {
          primaryColor:
            raw.ui?.tokens?.primaryColor?.trim() ||
            fallbackUi.tokens.primaryColor,
          neutralPalette:
            raw.ui?.tokens?.neutralPalette?.trim() ||
            fallbackUi.tokens.neutralPalette,
          accentColor:
            raw.ui?.tokens?.accentColor?.trim() || fallbackUi.tokens.accentColor,
          fontSans:
            raw.ui?.tokens?.fontSans?.trim() || fallbackUi.tokens.fontSans,
          fontMono:
            raw.ui?.tokens?.fontMono?.trim() || fallbackUi.tokens.fontMono,
          radiusScale:
            raw.ui?.tokens?.radiusScale?.trim() ||
            fallbackUi.tokens.radiusScale,
        },
        interactionRules:
          raw.ui?.interactionRules?.filter((s) => s.trim().length > 0)
            ?.length
            ? raw.ui.interactionRules.map((s) => s.trim()).filter(Boolean)
            : [...fallbackUi.interactionRules],
        responsiveBreakpoints:
          raw.ui?.responsiveBreakpoints?.filter((s) => s.trim().length > 0)
            ?.length
            ? raw.ui.responsiveBreakpoints.map((s) => s.trim()).filter(Boolean)
            : [...fallbackUi.responsiveBreakpoints],
        accessibilityRules:
          raw.ui?.accessibilityRules?.filter((s) => s.trim().length > 0)
            ?.length
            ? raw.ui.accessibilityRules.map((s) => s.trim()).filter(Boolean)
            : [...fallbackUi.accessibilityRules],
        ...(mergedInspiration.length > 0
          ? { inspirationSources: mergedInspiration }
          : {}),
      }
    : undefined;

  const cleanPackages = (raw.stack.packages ?? [])
    .filter((p) => p.name.trim() && p.purpose.trim())
    .map((p) => {
      const url = p.officialDocsUrl?.trim();
      return {
        name: p.name.trim(),
        purpose: p.purpose.trim(),
        ...(url && /^https?:\/\/\S+$/i.test(url)
          ? { officialDocsUrl: url }
          : {}),
      };
    });

  const normalizedStack = {
    presetId: raw.stack.presetId,
    hasUi: raw.stack.hasUi,
    language: raw.stack.language.trim(),
    framework: raw.stack.framework.trim(),
    ...(raw.stack.styling?.trim() ? { styling: raw.stack.styling.trim() } : {}),
    database: raw.stack.database.trim(),
    auth: raw.stack.auth.trim(),
    deployment: raw.stack.deployment.trim(),
    additionalServices: (raw.stack.additionalServices ?? [])
      .map((s) => s.trim())
      .filter(Boolean),
    packages: cleanPackages,
  };

  const candidate = {
    schemaVersion: "1.0" as const,
    project: {
      name: raw.project.name.trim().slice(0, 100),
      slug: slugifyProjectName(raw.project.slug || raw.project.name),
      tagline: raw.project.tagline.trim(),
      overview: raw.project.overview.trim(),
      problemStatement: raw.project.problemStatement.trim(),
      targetUsers: raw.project.targetUsers.map((u) => ({
        role: u.role.trim() || "End User",
        description: u.description.trim() || "Primary application user",
        primaryGoals: nonEmptyList(u.primaryGoals, "Complete core tasks"),
      })),
      coreWorkflows: raw.project.coreWorkflows.map((wf) => ({
        name: wf.name.trim() || "Core Workflow",
        trigger: wf.trigger.trim() || "User initiates workflow",
        steps: nonEmptyList(wf.steps, "Execute primary workflow action"),
        outcome: wf.outcome.trim() || "Action completed and persisted",
        ...(wf.edgeCases?.filter((s) => s.trim()).length
          ? { edgeCases: wf.edgeCases.map((s) => s.trim()).filter(Boolean) }
          : {}),
        ...(wf.acceptanceChecks?.filter((s) => s.trim()).length
          ? {
              acceptanceChecks: wf.acceptanceChecks
                .map((s) => s.trim())
                .filter(Boolean),
            }
          : {}),
      })),
      businessRules: (raw.project.businessRules ?? [])
        .map((s) => s.trim())
        .filter(Boolean),
      assumptionsAndUnknowns: (raw.project.assumptionsAndUnknowns ?? [])
        .map((s) => s.trim())
        .filter(Boolean),
      inScope:
        raw.project.inScope?.filter((s) => s.trim()).length
          ? raw.project.inScope.map((s) => s.trim()).filter(Boolean)
          : ["Core v1 application workflows"],
      nonGoals:
        raw.project.nonGoals?.filter((s) => s.trim()).length
          ? raw.project.nonGoals.map((s) => s.trim()).filter(Boolean)
          : ["Out-of-scope enterprise add-ons deferred beyond v1"],
    },
    builderProfile:
      enforce?.builderProfile ?? raw.builderProfile ?? "first-time",
    agentTargets: resolvedTargets,
    stack: {
      ...normalizedStack,
      surface: resolveStackSurface({
        ...normalizedStack,
        surface: raw.stack.surface,
      }),
    },
    architecture: {
      summary: raw.architecture.summary.trim(),
      ...(raw.architecture.architecturalStyle?.trim()
        ? { architecturalStyle: raw.architecture.architecturalStyle.trim() }
        : {}),
      ...(raw.architecture.workspaceAndAuthModel?.trim()
        ? {
            workspaceAndAuthModel:
              raw.architecture.workspaceAndAuthModel.trim(),
          }
        : {}),
      ...(raw.architecture.folderStructure?.filter((s) => s.trim()).length
        ? {
            folderStructure: raw.architecture.folderStructure
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : {}),
      systemBoundaries: raw.architecture.systemBoundaries.map((b) => ({
        name: b.name.trim(),
        responsibility: b.responsibility.trim(),
        ownsData: (b.ownsData ?? []).map((s) => s.trim()).filter(Boolean),
        forbiddenDependencies: (b.forbiddenDependencies ?? [])
          .map((s) => s.trim())
          .filter(Boolean),
      })),
      dataModelEntities: (raw.architecture.dataModelEntities ?? []).map(
        (e) => ({
          name: e.name.trim() || "Entity",
          description: e.description.trim() || "Core domain record",
          keyFields: nonEmptyList(e.keyFields, "id"),
          ownershipRule:
            e.ownershipRule.trim() || "Scoped to authenticated owner",
        }),
      ),
      securityInvariants: nonEmptyList(
        raw.architecture.securityInvariants,
        "Verify authentication and ownership on every private read and write",
      ),
      externalIntegrations: (raw.architecture.externalIntegrations ?? []).map(
        (ext) => ({
          name: ext.name.trim(),
          purpose: ext.purpose.trim(),
          adapterBoundary: ext.adapterBoundary.trim(),
        }),
      ),
    },
    buildPlan: {
      phases: raw.buildPlan.phases.map((p, idx) => ({
        id: p.id.trim() || `phase-${idx + 1}`,
        title: p.title.trim() || `Phase ${idx + 1}`,
        dependsOn: (p.dependsOn ?? []).map((s) => s.trim()).filter(Boolean),
        goal: p.goal.trim() || "Deliver phase milestone",
        deliverables: nonEmptyList(
          p.deliverables,
          "Implemented and tested phase module",
        ),
        acceptanceChecks: (p.acceptanceChecks ?? [])
          .map((s) => s.trim())
          .filter(Boolean),
        verificationGate:
          p.verificationGate.trim() ||
          "All phase tests and build checks pass",
      })),
    },
    codeStandards: {
      namingConventions: nonEmptyList(
        raw.codeStandards.namingConventions,
        "Use clear, consistent domain-aligned names",
      ),
      typingAndValidationRules: nonEmptyList(
        raw.codeStandards.typingAndValidationRules,
        "Validate all external and API inputs with strict runtime schemas",
      ),
      errorHandlingRules: nonEmptyList(
        raw.codeStandards.errorHandlingRules,
        "Return safe, actionable errors without exposing internal secrets",
      ),
      testingRules: nonEmptyList(
        raw.codeStandards.testingRules,
        "Cover core domain and API seams with automated tests",
      ),
      definitionOfDone: nonEmptyList(
        raw.codeStandards.definitionOfDone,
        "Typecheck, lint, tests, and build pass cleanly",
      ),
      verificationCommands: {
        install: raw.codeStandards.verificationCommands.install.trim(),
        dev: raw.codeStandards.verificationCommands.dev.trim(),
        typecheck:
          raw.codeStandards.verificationCommands.typecheck?.trim() || null,
        lint: raw.codeStandards.verificationCommands.lint?.trim() || null,
        test: raw.codeStandards.verificationCommands.test.trim(),
        build: raw.codeStandards.verificationCommands.build.trim(),
      },
    },
    ...(resolvedUi ? { ui: resolvedUi } : {}),
    workflowConfig: {
      graphifyMode: "ast-zero-credit" as const,
      requireFreshSubagentReview:
        raw.workflowConfig?.requireFreshSubagentReview ?? true,
      requireAntiFalsificationAudit: true,
      ...(raw.workflowConfig?.sharedContentionPaths?.filter((s) => s.trim())
        .length
        ? {
            sharedContentionPaths: raw.workflowConfig.sharedContentionPaths
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : {}),
      ...(raw.workflowConfig?.domainRiskChecks?.length
        ? { domainRiskChecks: raw.workflowConfig.domainRiskChecks }
        : {}),
      companionSkills: mergedSkills,
    },
    gitignoreExtras: (raw.gitignoreExtras ?? [])
      .map((s) => s.trim())
      .filter(Boolean),
  };

  return projectBlueprintSchema.parse(candidate);
}

function resolveObjectGenerationMode(
  credentials?: ByokCredentials,
): "json" | "auto" {
  // WHY: Groq, OpenRouter, and custom OpenAI-compatible gateways use structuredOutputs: false.
  // Without mode: "json", AI SDK defaults to mode: "tool", and Groq's Llama tool-call parser
  // fails with "Failed to parse tool call arguments as JSON" on large nested ProjectBlueprint payloads.
  if (
    credentials?.baseUrl ||
    credentials?.provider === "groq" ||
    credentials?.provider === "openrouter"
  ) {
    return "json";
  }
  return "auto";
}

function buildProviderOptionsForModel(modelId: string) {
  // Cap reasoning latency on Gemini 2.5 Flash so large blueprint JSON returns in seconds
  // without risking serverless timeouts; skip on 2.0/Pro/3.x/OpenAI/Anthropic.
  if (modelId.includes("2.5-flash")) {
    return {
      google: {
        thinkingConfig: { thinkingBudget: 512 },
      },
    };
  }
  return undefined;
}

async function executeWithModel<T>(
  params: { credentials?: ByokCredentials; modelOverride?: LanguageModelV1 },
  executor: (
    model: LanguageModelV1,
    modelId: string,
    abortSignal?: AbortSignal,
  ) => Promise<T>,
  firstAttemptTimeoutMs = 36_000,
): Promise<T> {
  if (params.modelOverride) {
    return executor(params.modelOverride, params.modelOverride.modelId);
  }
  if (!params.credentials) {
    throw new Error("Either credentials or modelOverride is required.");
  }
  return runWithAutoModelFallback(
    params.credentials,
    (model, modelId, abortSignal) => executor(model, modelId, abortSignal),
    { firstAttemptTimeoutMs, maxTotalBudgetMs: 54_000, maxCandidates: 3 },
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

  const objectMode = resolveObjectGenerationMode(params.credentials);

  const { object } = await executeWithModel(
    params,
    (model, modelId, abortSignal) =>
      generateObject({
        model,
        mode: objectMode,
        schema: llmClarificationRoundSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
        providerOptions: buildProviderOptionsForModel(modelId),
      }),
    32_000,
  );

  return normalizeClarificationRound(object, params.roundNumber);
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

  const objectMode = resolveObjectGenerationMode(params.credentials);

  const { object } = await executeWithModel(
    params,
    (model, modelId, abortSignal) =>
      generateObject({
        model,
        mode: objectMode,
        schema: llmProjectBlueprintSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
        providerOptions: buildProviderOptionsForModel(modelId),
      }),
    42_000,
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

  const objectMode = resolveObjectGenerationMode(params.credentials);

  const { object } = await executeWithModel(
    params,
    (model, modelId, abortSignal) =>
      generateObject({
        model,
        mode: objectMode,
        schema: llmProjectBlueprintSchema,
        system,
        prompt,
        temperature: 0.2,
        maxRetries: 0,
        abortSignal,
        providerOptions: buildProviderOptionsForModel(modelId),
      }),
    42_000,
  );

  const blueprint = normalizeBlueprint(object);
  const bundle = renderProjectBundle(blueprint);
  const validation = validateGeneratedBundle(bundle);

  return { blueprint, bundle, validation };
}
