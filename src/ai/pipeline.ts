import { generateText, type LanguageModelV1 } from "ai";
import { jsonrepair } from "jsonrepair";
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
  type PlatformSurface,
  type ProjectBlueprint,
  type StackPresetId,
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

const CLARIFICATION_JSON_CONTRACT = `
OUTPUT FORMAT (STRICT):
Return ONLY a single valid raw JSON object matching this exact structure (no markdown fences, no commentary before or after):
{
  "roundNumber": 1,
  "summary": "One short sentence summarizing what is clear and what we need to decide.",
  "detectedDecisions": ["Decision already stated in the user's spec"],
  "questions": [
    {
      "id": "kebab-case-id",
      "topic": "Short Topic Label",
      "question": "Clear question for the user?",
      "whyItMatters": "One crisp sentence under 18 words.",
      "options": [
        {
          "id": "option-id",
          "label": "Short Option Name",
          "description": "One concise line under 14 words.",
          "recommended": true
        },
        {
          "id": "option-id-2",
          "label": "Alternative Option",
          "description": "One concise line under 14 words.",
          "recommended": false
        }
      ],
      "allowCustomInput": true
    }
  ]
}`;

const BLUEPRINT_JSON_CONTRACT = `
OUTPUT FORMAT (STRICT):
Return ONLY one valid raw JSON object (no markdown fences, no commentary before or after). Escape any inner double quotes with \\".
Allowed stack.presetId: "nextjs-supabase" | "nextjs-insforge" | "expo-supabase" | "tauri-desktop" | "node-cli" | "python-fastapi" | "custom".
Allowed stack.surface: "web" | "mobile" | "desktop" | "cli" | "api".
{
  "schemaVersion": "1.0",
  "project": {
    "name": "Project Name", "slug": "kebab-case", "tagline": "...", "overview": "...", "problemStatement": "...",
    "targetUsers": [{ "role": "...", "description": "...", "primaryGoals": ["..."] }],
    "coreWorkflows": [{ "name": "...", "trigger": "...", "steps": ["..."], "outcome": "...", "edgeCases": ["..."], "acceptanceChecks": ["..."] }],
    "businessRules": ["..."], "assumptionsAndUnknowns": ["..."], "inScope": ["..."], "nonGoals": ["..."]
  },
  "builderProfile": "first-time",
  "agentTargets": ["vscode", "t3-code"],
  "stack": {
    "presetId": "custom", "surface": "web", "hasUi": true, "language": "TypeScript", "framework": "...",
    "styling": "...", "database": "...", "auth": "...", "deployment": "...", "additionalServices": [],
    "packages": [{ "name": "...", "purpose": "...", "officialDocsUrl": "https://..." }]
  },
  "architecture": {
    "summary": "...", "architecturalStyle": "...", "workspaceAndAuthModel": "...", "folderStructure": ["..."],
    "systemBoundaries": [{ "name": "...", "responsibility": "...", "ownsData": ["..."], "forbiddenDependencies": ["..."] }],
    "dataModelEntities": [{ "name": "...", "description": "...", "keyFields": ["..."], "ownershipRule": "..." }],
    "securityInvariants": ["..."],
    "externalIntegrations": [{ "name": "...", "purpose": "...", "adapterBoundary": "..." }]
  },
  "buildPlan": {
    "phases": [{ "id": "phase-1", "title": "...", "dependsOn": [], "goal": "...", "deliverables": ["..."], "acceptanceChecks": ["..."], "verificationGate": "..." }]
  },
  "codeStandards": {
    "namingConventions": ["..."], "typingAndValidationRules": ["..."], "errorHandlingRules": ["..."], "testingRules": ["..."], "definitionOfDone": ["..."],
    "verificationCommands": { "install": "...", "dev": "...", "typecheck": "...", "lint": "...", "test": "...", "build": "..." }
  },
  "ui": {
    "designDirection": "...", "componentLibrary": "...",
    "tokens": { "primaryColor": "#0f766e", "neutralPalette": "slate", "accentColor": "#14b8a6", "fontSans": "Inter", "fontMono": "JetBrains Mono", "radiusScale": "0.5rem" },
    "interactionRules": ["..."], "responsiveBreakpoints": ["..."], "accessibilityRules": ["..."], "inspirationSources": []
  },
  "workflowConfig": {
    "graphifyMode": "ast-zero-credit", "requireFreshSubagentReview": true, "requireAntiFalsificationAudit": true,
    "sharedContentionPaths": ["..."],
    "domainRiskChecks": [{ "area": "...", "failureMode": "...", "requiredCheck": "..." }],
    "companionSkills": [
      { "id": "graphify", "name": "Graphify", "installCommand": "npx skills add safishamsi/graphify", "purpose": "Zero-credit AST knowledge graph", "required": true },
      { "id": "ponytail", "name": "Ponytail", "installCommand": "npx skills add DietrichGebert/ponytail", "purpose": "Feature behavior memory", "required": true }
    ]
  },
  "gitignoreExtras": []
}`;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => asString(item)).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "true") return true;
    if (lower === "false") return false;
  }
  return fallback;
}

function healEcosystemDrift(text: string): string {
  return text
    .replace(/\.graphify\/ast-index\.json/gi, "graphify-out/graph.json")
    .replace(/\.graphify\/[a-z0-9._-]*/gi, "graphify-out/graph.json")
    .replace(/\bJest\s+with\s+convex\/testing\b/gi, "Vitest with convex-test")
    .replace(/\bconvex\/testing\b/g, "convex-test");
}

function nonEmptyList(
  items: readonly string[] | undefined,
  fallback: string,
): string[] {
  const cleaned = (items ?? [])
    .map((s) => healEcosystemDrift(s.trim()))
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : [fallback];
}

/**
 * Extracts a balanced `{ ... }` JSON object from arbitrary LLM text output,
 * ignoring braces inside string literals.
 */
function extractBalancedJsonObject(input: string): string | null {
  const start = input.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < input.length; i += 1) {
    const ch = input[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return input.slice(start, i + 1);
      }
    }
  }

  // Truncated JSON: return from first `{` to end so repair can close open frames
  return input.slice(start);
}

/**
 * Repairs common LLM JSON quirks: trailing commas, raw newlines inside strings,
 * and truncated closing brackets/braces.
 */
function repairJsonText(input: string): string {
  // 1. Escape raw control characters inside double-quoted strings
  let out = "";
  let inString = false;
  let escaped = false;
  const stack: string[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]!;
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === "\\") {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === "\n") {
        out += "\\n";
      } else if (ch === "\r") {
        out += "\\r";
      } else if (ch === "\t") {
        out += "\\t";
      } else {
        out += ch;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
    } else if (ch === "{" || ch === "[") {
      stack.push(ch === "{" ? "}" : "]");
      out += ch;
    } else if (ch === "}" || ch === "]") {
      if (stack.length > 0 && stack[stack.length - 1] === ch) {
        stack.pop();
      }
      out += ch;
    } else {
      out += ch;
    }
  }

  // Close an unterminated string if output truncated mid-string
  if (inString) {
    if (escaped) {
      out = out.slice(0, -1);
    }
    out += '"';
  }

  // Remove trailing commas before closing brackets/braces or at EOF
  out = out.replace(/,\s*([}\]])/g, "$1").replace(/,\s*$/, "");

  // Close any unclosed brackets/braces from truncated output
  while (stack.length > 0) {
    out += stack.pop();
  }

  return out.replace(/,\s*([}\]])/g, "$1");
}

/**
 * Provider-agnostic JSON extractor & parser. Handles raw JSON, markdown fences,
 * `<think>...</think>` reasoning blocks (DeepSeek/Qwen3), trailing commas, and
 * minor truncation cleanly across Groq, OpenRouter, Gemini, OpenAI, and Claude.
 */
export function extractAndParseJson(rawText: string): unknown {
  const withoutThinking = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, "")
    .trim();

  const unfenced = withoutThinking
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const candidates = [unfenced];
  const balanced = extractBalancedJsonObject(unfenced);
  if (balanced && balanced !== unfenced) {
    candidates.push(balanced);
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (isRecord(parsed)) {
        return parsed;
      }
    } catch {
      // Try jsonrepair below
    }

    try {
      // WHY: jsonrepair cleanly fixes real-world LLM JSON errors across all providers:
      // unescaped quotes inside strings (e.g. "Trusted Lender"), mid-key/mid-colon truncation,
      // trailing/missing commas, comments, smart quotes, and single-quoted strings.
      const repaired = jsonrepair(candidate);
      const parsed = JSON.parse(repaired);
      if (isRecord(parsed)) {
        return parsed;
      }
    } catch {
      // Try custom bracket-balancing repair + jsonrepair below
    }

    try {
      const repaired = jsonrepair(repairJsonText(candidate));
      const parsed = JSON.parse(repaired);
      if (isRecord(parsed)) {
        return parsed;
      }
    } catch {
      // Try next candidate
    }
  }

  throw new Error("Model output could not be parsed as valid JSON.");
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

/**
 * Heals minor LLM output quirks in ClarificationRound (such as marking 0 or >1
 * options as recommended, missing IDs, or non-string fields) before strict domain validation.
 */
export function normalizeClarificationRound(
  rawInput: unknown,
  roundNumber: 1 | 2,
): ClarificationRound {
  const raw = isRecord(rawInput) ? rawInput : {};
  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];

  const normalizedQuestions = rawQuestions
    .slice(0, 6)
    .filter((item): item is Record<string, unknown> => isRecord(item))
    .map((q, qIdx) => {
      const rawOptions = Array.isArray(q.options)
        ? q.options.filter((o): o is Record<string, unknown> => isRecord(o))
        : [];

      if (rawOptions.length < 2) {
        return null;
      }

      const trimmedOptions = rawOptions.slice(0, 5).map((opt, oIdx) => {
        const label = asString(opt.label) || `Option ${oIdx + 1}`;
        return {
          id: asString(opt.id) || `opt-${qIdx + 1}-${oIdx + 1}`,
          label,
          description:
            asString(opt.description) || label || "Select this option.",
          recommended: asBoolean(opt.recommended, false),
        };
      });

      const firstRecIdx = trimmedOptions.findIndex((o) => o.recommended);
      const chosenRecIdx = firstRecIdx >= 0 ? firstRecIdx : 0;

      const exactOneRecommended = trimmedOptions.map((opt, idx) => ({
        ...opt,
        recommended: idx === chosenRecIdx,
      }));

      return {
        id: asString(q.id) || `q-${qIdx + 1}`,
        topic: asString(q.topic) || "Project Setup",
        question: asString(q.question) || "Which option fits your project best?",
        whyItMatters:
          asString(q.whyItMatters) ||
          "Shapes your generated project architecture and rules.",
        options: exactOneRecommended,
        allowCustomInput: asBoolean(q.allowCustomInput, true),
      };
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);

  return clarificationRoundSchema.parse({
    roundNumber,
    summary:
      asString(raw.summary) ||
      "Here are a few quick choices to tailor your project setup.",
    detectedDecisions: asStringArray(raw.detectedDecisions),
    questions: normalizedQuestions,
  });
}

function resolvePresetId(stack: Record<string, unknown>): StackPresetId {
  const rawPreset = asString(stack.presetId).toLowerCase();
  const parsed = stackPresetIdSchema.safeParse(rawPreset);
  if (parsed.success) return parsed.data;

  const combined =
    `${rawPreset} ${asString(stack.framework)} ${asString(stack.database)} ${asString(stack.language)}`.toLowerCase();

  if (combined.includes("insforge")) return "nextjs-insforge";
  if (combined.includes("expo") || combined.includes("react native")) {
    return "expo-supabase";
  }
  if (combined.includes("tauri") || combined.includes("electron")) {
    return "tauri-desktop";
  }
  if (combined.includes("fastapi") || combined.includes("python")) {
    return "python-fastapi";
  }
  if (combined.includes("cli")) return "node-cli";
  if (combined.includes("supabase") || combined.includes("next")) {
    return "nextjs-supabase";
  }
  return "custom";
}

function resolveBuilderProfile(
  value: unknown,
  enforced?: BuilderProfileId,
): BuilderProfileId {
  if (enforced) return enforced;
  const parsed = builderProfileIdSchema.safeParse(asString(value));
  return parsed.success ? parsed.data : "first-time";
}

function resolveAgentTargets(
  value: unknown,
  enforced?: readonly AgentTargetId[],
): AgentTargetId[] {
  if (enforced && enforced.length > 0) {
    return Array.from(new Set(enforced));
  }
  const fromRaw = Array.isArray(value)
    ? value
        .map((item) => agentTargetIdSchema.safeParse(asString(item)))
        .filter((res) => res.success)
        .map((res) => res.data)
    : [];

  return fromRaw.length > 0
    ? Array.from(new Set(fromRaw))
    : (["vscode", "t3-code"] as AgentTargetId[]);
}

/**
 * Normalizes a model-generated blueprint (even from loose/partial open-weight LLM JSON)
 * by filling any omitted structural defaults from the matching stack preset while preserving
 * 100% of the LLM's project-specific domain content, compulsory skills, slugs, and targets.
 */
export function normalizeBlueprint(
  rawInput: unknown,
  enforce?: {
    builderProfile?: BuilderProfileId;
    agentTargets?: readonly AgentTargetId[];
    inspirationSources?: readonly string[];
  },
): ProjectBlueprint {
  const raw = isRecord(rawInput) ? rawInput : {};
  const rawProject = isRecord(raw.project) ? raw.project : {};
  const rawStack = isRecord(raw.stack) ? raw.stack : {};
  const rawArch = isRecord(raw.architecture) ? raw.architecture : {};
  const rawBuildPlan = isRecord(raw.buildPlan) ? raw.buildPlan : {};
  const rawStandards = isRecord(raw.codeStandards) ? raw.codeStandards : {};
  const rawUi = isRecord(raw.ui) ? raw.ui : null;
  const rawWorkflow = isRecord(raw.workflowConfig) ? raw.workflowConfig : {};

  const resolvedProfile = resolveBuilderProfile(
    raw.builderProfile,
    enforce?.builderProfile,
  );
  const resolvedTargets = resolveAgentTargets(
    raw.agentTargets,
    enforce?.agentTargets,
  );
  const resolvedPresetId = resolvePresetId(rawStack);

  const projectName = (asString(rawProject.name) || "My Application").slice(
    0,
    100,
  );
  const projectTagline =
    asString(rawProject.tagline) ||
    `${projectName} built with a validated Graph Engineering workflow.`;
  const projectOverview = asString(rawProject.overview) || projectTagline;

  const seed = createBlueprintFromPreset({
    projectName,
    tagline: projectTagline,
    overview: projectOverview,
    presetId: resolvedPresetId,
    builderProfile: resolvedProfile,
    agentTargets: resolvedTargets,
  });

  const rawSurfaceParsed = platformSurfaceSchema.safeParse(
    asString(rawStack.surface).toLowerCase(),
  );
  const rawSurface: PlatformSurface | undefined = rawSurfaceParsed.success
    ? rawSurfaceParsed.data
    : undefined;

  const hasUi = asBoolean(
    rawStack.hasUi,
    rawSurface ? rawSurface !== "cli" && rawSurface !== "api" : seed.stack.hasUi,
  );

  const rawPackages = Array.isArray(rawStack.packages)
    ? rawStack.packages.filter((p): p is Record<string, unknown> => isRecord(p))
    : [];
  const cleanPackages = rawPackages
    .map((p) => {
      const name = asString(p.name);
      const purpose = asString(p.purpose);
      const url = asString(p.officialDocsUrl);
      if (!name || !purpose) return null;
      return {
        name,
        purpose,
        ...(url && /^https?:\/\/\S+$/i.test(url)
          ? { officialDocsUrl: url }
          : {}),
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const normalizedStackBase = {
    presetId: resolvedPresetId,
    hasUi,
    language: asString(rawStack.language) || seed.stack.language,
    framework: asString(rawStack.framework) || seed.stack.framework,
    ...(asString(rawStack.styling) || seed.stack.styling
      ? { styling: asString(rawStack.styling) || seed.stack.styling }
      : {}),
    database: asString(rawStack.database) || seed.stack.database,
    auth: asString(rawStack.auth) || seed.stack.auth,
    deployment: asString(rawStack.deployment) || seed.stack.deployment,
    additionalServices: asStringArray(rawStack.additionalServices),
    packages: cleanPackages.length > 0 ? cleanPackages : seed.stack.packages,
  };

  const resolvedSurface = resolveStackSurface({
    ...normalizedStackBase,
    surface: rawSurface,
  });

  // Target users
  const rawTargetUsers = Array.isArray(rawProject.targetUsers)
    ? rawProject.targetUsers.filter((u): u is Record<string, unknown> =>
        isRecord(u),
      )
    : [];
  const targetUsers =
    rawTargetUsers.length > 0
      ? rawTargetUsers.map((u) => ({
          role: asString(u.role) || "End User",
          description: asString(u.description) || "Primary application user",
          primaryGoals: nonEmptyList(
            asStringArray(u.primaryGoals),
            "Complete core tasks",
          ),
        }))
      : seed.project.targetUsers;

  // Core workflows
  const rawWorkflows = Array.isArray(rawProject.coreWorkflows)
    ? rawProject.coreWorkflows.filter((wf): wf is Record<string, unknown> =>
        isRecord(wf),
      )
    : [];
  const coreWorkflows =
    rawWorkflows.length > 0
      ? rawWorkflows.map((wf) => {
          const edgeCases = asStringArray(wf.edgeCases);
          const acceptanceChecks = asStringArray(wf.acceptanceChecks);
          return {
            name: asString(wf.name) || "Core Workflow",
            trigger: asString(wf.trigger) || "User initiates workflow",
            steps: nonEmptyList(
              asStringArray(wf.steps),
              "Execute primary workflow action",
            ),
            outcome: asString(wf.outcome) || "Action completed and persisted",
            ...(edgeCases.length > 0 ? { edgeCases } : {}),
            ...(acceptanceChecks.length > 0 ? { acceptanceChecks } : {}),
          };
        })
      : seed.project.coreWorkflows;

  // Architecture
  const rawBoundaries = Array.isArray(rawArch.systemBoundaries)
    ? rawArch.systemBoundaries.filter((b): b is Record<string, unknown> =>
        isRecord(b),
      )
    : [];
  const systemBoundaries =
    rawBoundaries.length > 0
      ? rawBoundaries
          .map((b) => ({
            name: asString(b.name),
            responsibility: asString(b.responsibility),
            ownsData: asStringArray(b.ownsData),
            forbiddenDependencies: asStringArray(b.forbiddenDependencies),
          }))
          .filter((b) => b.name && b.responsibility)
      : seed.architecture.systemBoundaries;

  const rawEntities = Array.isArray(rawArch.dataModelEntities)
    ? rawArch.dataModelEntities.filter((e): e is Record<string, unknown> =>
        isRecord(e),
      )
    : [];
  const dataModelEntities =
    rawEntities.length > 0
      ? rawEntities.map((e) => ({
          name: asString(e.name) || "Entity",
          description: asString(e.description) || "Core domain record",
          keyFields: nonEmptyList(asStringArray(e.keyFields), "id"),
          ownershipRule:
            asString(e.ownershipRule) || "Scoped to authenticated owner",
        }))
      : seed.architecture.dataModelEntities;

  const rawIntegrations = Array.isArray(rawArch.externalIntegrations)
    ? rawArch.externalIntegrations.filter((ext): ext is Record<string, unknown> =>
        isRecord(ext),
      )
    : [];
  const externalIntegrations = rawIntegrations
    .map((ext) => ({
      name: asString(ext.name),
      purpose: asString(ext.purpose),
      adapterBoundary: asString(ext.adapterBoundary) || "src/lib/integrations/",
    }))
    .filter((ext) => ext.name && ext.purpose);

  // Build phases
  const rawPhases = Array.isArray(rawBuildPlan.phases)
    ? rawBuildPlan.phases.filter((p): p is Record<string, unknown> =>
        isRecord(p),
      )
    : [];
  const phases =
    rawPhases.length > 0
      ? rawPhases.map((p, idx) => ({
          id: asString(p.id) || `phase-${idx + 1}`,
          title: healEcosystemDrift(asString(p.title)) || `Phase ${idx + 1}`,
          dependsOn: asStringArray(p.dependsOn),
          goal:
            healEcosystemDrift(asString(p.goal)) || "Deliver phase milestone",
          deliverables: nonEmptyList(
            asStringArray(p.deliverables),
            "Implemented and tested phase module",
          ),
          acceptanceChecks: asStringArray(p.acceptanceChecks).map(
            healEcosystemDrift,
          ),
          verificationGate:
            healEcosystemDrift(asString(p.verificationGate)) ||
            "All phase tests and build checks pass",
        }))
      : seed.buildPlan.phases;

  // Code standards & verification commands
  const rawCmds = isRecord(rawStandards.verificationCommands)
    ? rawStandards.verificationCommands
    : {};
  const verificationCommands = {
    install:
      asString(rawCmds.install) ||
      seed.codeStandards.verificationCommands.install,
    dev: asString(rawCmds.dev) || seed.codeStandards.verificationCommands.dev,
    typecheck:
      rawCmds.typecheck === null
        ? null
        : asString(rawCmds.typecheck) ||
          seed.codeStandards.verificationCommands.typecheck,
    lint:
      rawCmds.lint === null
        ? null
        : asString(rawCmds.lint) || seed.codeStandards.verificationCommands.lint,
    test:
      asString(rawCmds.test) || seed.codeStandards.verificationCommands.test,
    build:
      asString(rawCmds.build) || seed.codeStandards.verificationCommands.build,
  };

  // UI
  const fallbackUi =
    seed.ui ??
    createBlueprintFromPreset({
      projectName: "App",
      tagline: "Application",
      overview: "Application",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    }).ui!;

  const rawTokens = rawUi && isRecord(rawUi.tokens) ? rawUi.tokens : {};
  const mergedInspiration = parseInspirationSources([
    ...(enforce?.inspirationSources ?? []),
    ...(rawUi ? asStringArray(rawUi.inspirationSources) : []),
  ]);

  const resolvedUi = hasUi
    ? {
        designDirection:
          (rawUi ? asString(rawUi.designDirection) : "") ||
          fallbackUi.designDirection,
        componentLibrary:
          (rawUi ? asString(rawUi.componentLibrary) : "") ||
          fallbackUi.componentLibrary,
        tokens: {
          primaryColor:
            asString(rawTokens.primaryColor) || fallbackUi.tokens.primaryColor,
          neutralPalette:
            asString(rawTokens.neutralPalette) ||
            fallbackUi.tokens.neutralPalette,
          accentColor:
            asString(rawTokens.accentColor) || fallbackUi.tokens.accentColor,
          fontSans: asString(rawTokens.fontSans) || fallbackUi.tokens.fontSans,
          fontMono: asString(rawTokens.fontMono) || fallbackUi.tokens.fontMono,
          radiusScale:
            asString(rawTokens.radiusScale) || fallbackUi.tokens.radiusScale,
        },
        interactionRules:
          rawUi && asStringArray(rawUi.interactionRules).length > 0
            ? asStringArray(rawUi.interactionRules)
            : [...fallbackUi.interactionRules],
        responsiveBreakpoints:
          rawUi && asStringArray(rawUi.responsiveBreakpoints).length > 0
            ? asStringArray(rawUi.responsiveBreakpoints)
            : [...fallbackUi.responsiveBreakpoints],
        accessibilityRules:
          rawUi && asStringArray(rawUi.accessibilityRules).length > 0
            ? asStringArray(rawUi.accessibilityRules)
            : [...fallbackUi.accessibilityRules],
        ...(mergedInspiration.length > 0
          ? { inspirationSources: mergedInspiration }
          : {}),
      }
    : undefined;

  // Companion skills & workflowConfig
  const rawSkillsList = Array.isArray(rawWorkflow.companionSkills)
    ? rawWorkflow.companionSkills.filter((s): s is Record<string, unknown> =>
        isRecord(s),
      )
    : [];
  const rawSkills = rawSkillsList
    .map((s) => ({
      id: asString(s.id),
      name: asString(s.name),
      installCommand: asString(s.installCommand),
      purpose: asString(s.purpose),
      required: asBoolean(s.required, true),
    }))
    .filter((s) => s.id && s.name && s.installCommand && s.purpose);

  const existingIds = new Set(rawSkills.map((s) => s.id.toLowerCase()));
  const mergedSkills = [...rawSkills];
  for (const requiredSkill of UNIVERSAL_COMPANION_SKILLS) {
    if (!existingIds.has(requiredSkill.id)) {
      mergedSkills.unshift({ ...requiredSkill });
    }
  }

  const sharedContentionPaths = asStringArray(
    rawWorkflow.sharedContentionPaths,
  );
  const rawDomainRisks = Array.isArray(rawWorkflow.domainRiskChecks)
    ? rawWorkflow.domainRiskChecks.filter((r): r is Record<string, unknown> =>
        isRecord(r),
      )
    : [];
  const domainRiskChecks = rawDomainRisks
    .map((r) => ({
      area: asString(r.area),
      failureMode: asString(r.failureMode),
      requiredCheck: asString(r.requiredCheck),
    }))
    .filter((r) => r.area && r.failureMode && r.requiredCheck);

  const folderStructure = asStringArray(rawArch.folderStructure);
  const architecturalStyle = asString(rawArch.architecturalStyle);
  const workspaceAndAuthModel = asString(rawArch.workspaceAndAuthModel);

  const candidate = {
    schemaVersion: "1.0" as const,
    project: {
      name: projectName,
      slug: slugifyProjectName(asString(rawProject.slug) || projectName),
      tagline: projectTagline,
      overview: projectOverview,
      problemStatement:
        asString(rawProject.problemStatement) || seed.project.problemStatement,
      targetUsers,
      coreWorkflows,
      businessRules: asStringArray(rawProject.businessRules),
      assumptionsAndUnknowns: asStringArray(rawProject.assumptionsAndUnknowns),
      inScope:
        asStringArray(rawProject.inScope).length > 0
          ? asStringArray(rawProject.inScope)
          : ["Core v1 application workflows"],
      nonGoals:
        asStringArray(rawProject.nonGoals).length > 0
          ? asStringArray(rawProject.nonGoals)
          : ["Out-of-scope enterprise add-ons deferred beyond v1"],
    },
    builderProfile: resolvedProfile,
    agentTargets: resolvedTargets,
    stack: {
      ...normalizedStackBase,
      surface: resolvedSurface,
    },
    architecture: {
      summary: asString(rawArch.summary) || seed.architecture.summary,
      ...(architecturalStyle ? { architecturalStyle } : {}),
      ...(workspaceAndAuthModel ? { workspaceAndAuthModel } : {}),
      ...(folderStructure.length > 0 ? { folderStructure } : {}),
      systemBoundaries:
        systemBoundaries.length > 0
          ? systemBoundaries
          : seed.architecture.systemBoundaries,
      dataModelEntities,
      securityInvariants: nonEmptyList(
        asStringArray(rawArch.securityInvariants),
        "Verify authentication and ownership on every private read and write",
      ),
      externalIntegrations,
    },
    buildPlan: {
      phases,
    },
    codeStandards: {
      namingConventions: nonEmptyList(
        asStringArray(rawStandards.namingConventions),
        seed.codeStandards.namingConventions[0] ??
          "Use clear, consistent domain-aligned names",
      ),
      typingAndValidationRules: nonEmptyList(
        asStringArray(rawStandards.typingAndValidationRules),
        seed.codeStandards.typingAndValidationRules[0] ??
          "Validate all external and API inputs with strict runtime schemas",
      ),
      errorHandlingRules: nonEmptyList(
        asStringArray(rawStandards.errorHandlingRules),
        seed.codeStandards.errorHandlingRules[0] ??
          "Return safe, actionable errors without exposing internal secrets",
      ),
      testingRules: nonEmptyList(
        asStringArray(rawStandards.testingRules),
        seed.codeStandards.testingRules[0] ??
          "Cover core domain and API seams with automated tests",
      ),
      definitionOfDone: nonEmptyList(
        asStringArray(rawStandards.definitionOfDone),
        seed.codeStandards.definitionOfDone[0] ??
          "Typecheck, lint, tests, and build pass cleanly",
      ),
      verificationCommands,
    },
    ...(resolvedUi ? { ui: resolvedUi } : {}),
    workflowConfig: {
      graphifyMode: "ast-zero-credit" as const,
      requireFreshSubagentReview: asBoolean(
        rawWorkflow.requireFreshSubagentReview,
        true,
      ),
      requireAntiFalsificationAudit: true,
      ...(sharedContentionPaths.length > 0 ? { sharedContentionPaths } : {}),
      ...(domainRiskChecks.length > 0 ? { domainRiskChecks } : {}),
      companionSkills: mergedSkills,
    },
    gitignoreExtras: asStringArray(raw.gitignoreExtras),
  };

  return projectBlueprintSchema.parse(candidate);
}

function buildProviderOptionsForModel(modelId: string) {
  // Cap reasoning latency on Gemini 2.5 Flash so large blueprint JSON returns in seconds
  // without risking serverless timeouts; skip on 2.0/Pro/3.x/OpenAI/Anthropic/Groq/OpenRouter.
  if (modelId.includes("2.5-flash")) {
    return {
      google: {
        thinkingConfig: { thinkingBudget: 512 },
      },
    };
  }
  return undefined;
}

/**
 * Verifies that a raw LLM-generated blueprint JSON actually reached the later
 * top-level sections (`buildPlan.phases`, `codeStandards`, `workflowConfig`)
 * rather than truncating mid-JSON and letting `normalizeBlueprint` silently
 * backfill generic 2-phase defaults.
 */
function assertBlueprintNotTruncated(
  parsed: unknown,
  finishReason?: string,
): void {
  const raw = isRecord(parsed) ? parsed : {};
  const rawBuildPlan = isRecord(raw.buildPlan) ? raw.buildPlan : null;
  const rawPhases =
    rawBuildPlan && Array.isArray(rawBuildPlan.phases)
      ? rawBuildPlan.phases
      : [];
  const hasCodeStandards = isRecord(raw.codeStandards);
  const hasWorkflowConfig = isRecord(raw.workflowConfig);

  if (
    rawPhases.length === 0 ||
    !hasCodeStandards ||
    (finishReason === "length" && !hasWorkflowConfig)
  ) {
    throw new Error(
      "Model output truncated before completing blueprint sections (incomplete JSON).",
    );
  }
}

/**
 * Executes a universal, provider-agnostic `generateText` call + resilient JSON
 * extraction/repair + completeness check + validation inside `runWithAutoModelFallback`.
 *
 * WHY: Provider-specific `generateObject` / `response_format` / tool-calling modes fail
 * inconsistently across Groq (`tool_use_failed` / `json_validate_failed`), Gemini
 * (`response_schema` grammar compiler 400s), OpenRouter `:free` models, and custom gateways.
 * Plain `generateText` + explicit JSON contract + jsonrepair + completeness gate + self-healing
 * normalizers works identically across every provider and fails over cleanly on bad/truncated output.
 */
async function generateValidatedJson<T>(
  params: {
    credentials?: ByokCredentials;
    modelOverride?: LanguageModelV1;
    system: string;
    prompt: string;
    jsonContract: string;
    maxTokens: number;
    firstAttemptTimeoutMs: number;
    assertComplete?: (parsed: unknown, finishReason?: string) => void;
  },
  normalizeAndValidate: (parsed: unknown) => T,
): Promise<T> {
  const fullSystem = `${params.system}\n\n${params.jsonContract}`;

  const runOnce = async (
    model: LanguageModelV1,
    modelId: string,
    abortSignal?: AbortSignal,
  ): Promise<T> => {
    const { text, finishReason } = await generateText({
      model,
      system: fullSystem,
      prompt: params.prompt,
      temperature: 0.2,
      maxTokens: params.maxTokens,
      maxRetries: 0,
      abortSignal,
      providerOptions: buildProviderOptionsForModel(modelId),
    });

    const parsed = extractAndParseJson(text);
    params.assertComplete?.(parsed, finishReason);
    return normalizeAndValidate(parsed);
  };

  if (params.modelOverride) {
    return runOnce(params.modelOverride, params.modelOverride.modelId);
  }
  if (!params.credentials) {
    throw new Error("Either credentials or modelOverride is required.");
  }

  return runWithAutoModelFallback(
    params.credentials,
    (model, modelId, abortSignal) => runOnce(model, modelId, abortSignal),
    {
      firstAttemptTimeoutMs: params.firstAttemptTimeoutMs,
      maxTotalBudgetMs: 54_000,
      maxCandidates: 4,
    },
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

  const isGroq = params.credentials?.provider === "groq" && !params.credentials.baseUrl;

  return generateValidatedJson(
    {
      credentials: params.credentials,
      modelOverride: params.modelOverride,
      system,
      prompt,
      jsonContract: CLARIFICATION_JSON_CONTRACT,
      maxTokens: isGroq ? 3200 : 4096,
      firstAttemptTimeoutMs: 32_000,
    },
    (parsed) => normalizeClarificationRound(parsed, params.roundNumber),
  );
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

  const isGroq = params.credentials?.provider === "groq" && !params.credentials.baseUrl;

  const blueprint = await generateValidatedJson(
    {
      credentials: params.credentials,
      modelOverride: params.modelOverride,
      system,
      prompt,
      jsonContract: BLUEPRINT_JSON_CONTRACT,
      maxTokens: isGroq ? 6400 : 8192,
      firstAttemptTimeoutMs: 42_000,
      assertComplete: assertBlueprintNotTruncated,
    },
    (parsed) =>
      normalizeBlueprint(parsed, {
        builderProfile: params.builderProfile,
        agentTargets: params.agentTargets,
        inspirationSources: parsedInspiration,
      }),
  );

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

  const isGroq = params.credentials?.provider === "groq" && !params.credentials.baseUrl;

  const blueprint = await generateValidatedJson(
    {
      credentials: params.credentials,
      modelOverride: params.modelOverride,
      system,
      prompt,
      jsonContract: BLUEPRINT_JSON_CONTRACT,
      maxTokens: isGroq ? 6400 : 8192,
      firstAttemptTimeoutMs: 42_000,
      assertComplete: assertBlueprintNotTruncated,
    },
    (parsed) => normalizeBlueprint(parsed),
  );

  const bundle = renderProjectBundle(blueprint);
  const validation = validateGeneratedBundle(bundle);

  return { blueprint, bundle, validation };
}
