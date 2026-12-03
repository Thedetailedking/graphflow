import { z } from "zod";
import { agentTargetIdSchema, type AgentTargetId } from "./agent-targets";
import {
  builderProfileIdSchema,
  type BuilderProfileId,
} from "./builder-profiles";
import {
  inferPlatformSurface,
  platformSurfaceSchema,
  STACK_PRESETS,
  stackPresetIdSchema,
  UNIVERSAL_COMPANION_SKILLS,
  type PlatformSurface,
  type StackPresetId,
} from "./stack-presets";

const nonEmptyString = z.string().trim().min(1);
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const targetUserSchema = z.object({
  role: nonEmptyString,
  description: nonEmptyString,
  primaryGoals: z.array(nonEmptyString).min(1),
});

export const coreWorkflowSchema = z.object({
  name: nonEmptyString,
  trigger: nonEmptyString,
  steps: z.array(nonEmptyString).min(1),
  outcome: nonEmptyString,
  edgeCases: z
    .array(nonEmptyString)
    .default([
      "Empty or invalid input returns actionable validation feedback without partial state corruption.",
    ]),
  acceptanceChecks: z
    .array(nonEmptyString)
    .default([
      "End-to-end flow persists expected state and enforces server-side authorization.",
    ]),
});

export const stackPackageSchema = z.object({
  name: nonEmptyString,
  purpose: nonEmptyString,
  // WHY: Avoid z.string().url() here because zod-to-json-schema emits format: "uri",
  // which Google Gemini's response_schema API rejects with 400 Bad Request.
  officialDocsUrl: z
    .string()
    .trim()
    .min(1)
    .refine((val) => /^https?:\/\/\S+$/i.test(val), {
      message: "Official docs URL must start with http:// or https://",
    })
    .optional(),
});

export const verificationCommandsSchema = z.object({
  install: nonEmptyString,
  dev: nonEmptyString,
  typecheck: nonEmptyString.nullable(),
  lint: nonEmptyString.nullable(),
  test: nonEmptyString,
  build: nonEmptyString,
});

export const systemBoundarySchema = z.object({
  name: nonEmptyString,
  responsibility: nonEmptyString,
  ownsData: z.array(nonEmptyString),
  forbiddenDependencies: z.array(nonEmptyString),
});

export const dataModelEntitySchema = z.object({
  name: nonEmptyString,
  description: nonEmptyString,
  keyFields: z.array(nonEmptyString).min(1),
  ownershipRule: nonEmptyString,
});

export const externalIntegrationSchema = z.object({
  name: nonEmptyString,
  purpose: nonEmptyString,
  adapterBoundary: nonEmptyString,
});

export const buildPhaseSchema = z.object({
  id: nonEmptyString,
  title: nonEmptyString,
  dependsOn: z.array(nonEmptyString).default([]),
  goal: nonEmptyString,
  deliverables: z.array(nonEmptyString).min(1),
  acceptanceChecks: z.array(nonEmptyString).default([]),
  verificationGate: nonEmptyString,
});

export const domainRiskCheckSchema = z.object({
  area: nonEmptyString,
  failureMode: nonEmptyString,
  requiredCheck: nonEmptyString,
});

export const uiTokensSchema = z.object({
  primaryColor: nonEmptyString,
  neutralPalette: nonEmptyString,
  accentColor: nonEmptyString,
  fontSans: nonEmptyString,
  fontMono: nonEmptyString,
  radiusScale: nonEmptyString,
});

export const uiBlueprintSchema = z.object({
  designDirection: nonEmptyString,
  componentLibrary: nonEmptyString,
  tokens: uiTokensSchema,
  interactionRules: z.array(nonEmptyString).min(1),
  responsiveBreakpoints: z.array(nonEmptyString).min(1),
  accessibilityRules: z.array(nonEmptyString).min(1),
  inspirationSources: z.array(nonEmptyString).optional(),
});

export const companionSkillSchema = z.object({
  id: nonEmptyString,
  name: nonEmptyString,
  installCommand: nonEmptyString,
  purpose: nonEmptyString,
  required: z.boolean(),
});

export const lockedDecisionSchema = z.object({
  topic: nonEmptyString,
  question: nonEmptyString,
  chosenAnswer: nonEmptyString,
  customNote: z.string().trim().optional(),
  rejectedOptions: z.array(nonEmptyString).default([]),
  isCustomOverride: z.boolean().default(false),
});

export const appliedTweakSchema = z.object({
  instruction: nonEmptyString,
  appliedAt: nonEmptyString,
});

export const sourceContextSchema = z.object({
  rawSpecText: nonEmptyString,
  lockedDecisions: z.array(lockedDecisionSchema).default([]),
  appliedTweaks: z.array(appliedTweakSchema).default([]),
});

export type LockedDecision = z.infer<typeof lockedDecisionSchema>;
export type AppliedTweak = z.infer<typeof appliedTweakSchema>;
export type SourceContext = z.infer<typeof sourceContextSchema>;

/**
 * Redacts obvious accidentally-pasted API keys, tokens, or DB credentials
 * before archiving user specification text into `context/source-spec.md`.
 */
export function redactAccidentalSecrets(text: string): string {
  return text
    .replace(/\b(?:sk-ant-|sk-or-v1-|sk-proj-|sk-)[A-Za-z0-9_-]{16,}\b/g, "<REDACTED_SECRET>")
    .replace(/\b(?:gsk_|ghp_|gho_|github_pat_|re_|ik_|pk_live_|sk_live_)[A-Za-z0-9_-]{16,}\b/g, "<REDACTED_SECRET>")
    .replace(/\bAIza[0-9A-Za-z_-]{24,}\b/g, "<REDACTED_SECRET>")
    .replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+(@)/gi, "$1<REDACTED_SECRET>$2")
    .replace(/(Bearer\s+)[A-Za-z0-9._-]{24,}/gi, "$1<REDACTED_SECRET>");
}

export const projectBlueprintSchema = z
  .object({
    schemaVersion: z.literal("1.0"),
    project: z.object({
      name: z.string().trim().min(2).max(100),
      slug: z
        .string()
        .trim()
        .min(2)
        .max(64)
        .regex(
          slugRegex,
          "Project slug must be lowercase kebab-case (letters, numbers, and hyphens only).",
        ),
      tagline: nonEmptyString,
      overview: nonEmptyString,
      problemStatement: nonEmptyString,
      targetUsers: z.array(targetUserSchema).min(1),
      coreWorkflows: z.array(coreWorkflowSchema).min(1),
      businessRules: z.array(nonEmptyString).default([]),
      assumptionsAndUnknowns: z.array(nonEmptyString).default([]),
      inScope: z.array(nonEmptyString).min(1),
      nonGoals: z.array(nonEmptyString).min(1),
    }),
    builderProfile: builderProfileIdSchema,
    agentTargets: z
      .array(agentTargetIdSchema)
      .min(1, "Select at least one coding agent target.")
      .refine(
        (targets) => new Set(targets).size === targets.length,
        "Agent targets must not contain duplicates.",
      ),
    stack: z.object({
      presetId: stackPresetIdSchema,
      surface: platformSurfaceSchema.optional(),
      hasUi: z.boolean(),
      language: nonEmptyString,
      framework: nonEmptyString,
      styling: nonEmptyString.optional(),
      database: nonEmptyString,
      auth: nonEmptyString,
      deployment: nonEmptyString,
      additionalServices: z.array(nonEmptyString),
      packages: z.array(stackPackageSchema),
    }),
    architecture: z.object({
      summary: nonEmptyString,
      architecturalStyle: nonEmptyString.default(
        "Modular monolith with clear domain boundaries and thin transport/UI layers",
      ),
      workspaceAndAuthModel: nonEmptyString.default(
        "Authenticated Actor -> Scope / Tenant Ownership -> Server-Side Permission Check -> Domain Operation (never rely on UI-only checks)",
      ),
      folderStructure: z
        .array(nonEmptyString)
        .default([
          "app/ or routes/ — Transport, routing, and thin request/page entrypoints",
          "features/ or domain/ — Core business rules, permissions, and use-cases",
          "services/ — Provider adapters (database, auth, email, billing, external APIs)",
          "lib/ — Shared pure utilities, schemas, and configuration",
        ]),
      systemBoundaries: z.array(systemBoundarySchema).min(1),
      dataModelEntities: z.array(dataModelEntitySchema),
      securityInvariants: z.array(nonEmptyString).min(1),
      externalIntegrations: z.array(externalIntegrationSchema),
    }),
    buildPlan: z.object({
      phases: z.array(buildPhaseSchema).min(1),
    }),
    codeStandards: z.object({
      namingConventions: z.array(nonEmptyString).min(1),
      typingAndValidationRules: z.array(nonEmptyString).min(1),
      errorHandlingRules: z.array(nonEmptyString).min(1),
      testingRules: z.array(nonEmptyString).min(1),
      definitionOfDone: z.array(nonEmptyString).min(1),
      verificationCommands: verificationCommandsSchema,
    }),
    ui: uiBlueprintSchema.optional(),
    workflowConfig: z.object({
      graphifyMode: z.literal("ast-zero-credit"),
      requireFreshSubagentReview: z.boolean(),
      // WHY: Google Gemini's response_schema rejects non-string enum/const values (like boolean true).
      // Using z.boolean().refine(...) emits { type: "boolean" } in JSON Schema while preserving strict type `true`.
      requireAntiFalsificationAudit: z
        .boolean()
        .refine((val): val is true => val === true, {
          message: "requireAntiFalsificationAudit must be true.",
        }),
      sharedContentionPaths: z
        .array(nonEmptyString)
        .default([
          "Database schema & migrations directory",
          "Global navigation shell / root layout",
          "Shared authentication & permission session resolver",
          "Package manifest & environment configuration",
        ]),
      domainRiskChecks: z
        .array(domainRiskCheckSchema)
        .default([
          {
            area: "Authorization & Data Scope",
            failureMode: "UI-only permission hiding or un-scoped queries leaking another user's/tenant's records",
            requiredCheck: "Verify server-side identity and ownership/tenant checks on every read and write path.",
          },
          {
            area: "Boundary & Input Validation",
            failureMode: "Malformed, empty, or oversized inputs causing unhandled crashes or partial writes",
            requiredCheck: "Validate external payloads at system boundaries and test empty/long/invalid inputs.",
          },
        ]),
      companionSkills: z.array(companionSkillSchema).min(2),
    }),
    gitignoreExtras: z.array(nonEmptyString),
    sourceContext: sourceContextSchema.optional(),
  })
  .superRefine((blueprint, ctx) => {
    if (blueprint.stack.hasUi && !blueprint.ui) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ui"],
        message:
          "UI configuration is required when stack.hasUi is true so ui-tokens.md, ui-rules.md, and ui-registry.md can be generated.",
      });
    }

    if (!blueprint.stack.hasUi && blueprint.ui) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ui"],
        message:
          "UI configuration must be omitted when stack.hasUi is false.",
      });
    }

    const skillIds = new Set(
      blueprint.workflowConfig.companionSkills.map((skill) =>
        skill.id.toLowerCase(),
      ),
    );
    if (!skillIds.has("graphify")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["workflowConfig", "companionSkills"],
        message:
          "Compulsory companion skill 'graphify' must be included in workflowConfig.companionSkills.",
      });
    }
    if (!skillIds.has("ponytail")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["workflowConfig", "companionSkills"],
        message:
          "Compulsory companion skill 'ponytail' must be included in workflowConfig.companionSkills.",
      });
    }
  });

export type ProjectBlueprint = z.infer<typeof projectBlueprintSchema>;

/**
 * Resolves the platform surface ("web" | "mobile" | "desktop" | "cli" | "api")
 * for any blueprint, including older saved blueprints created before `stack.surface` existed.
 */
export function resolveStackSurface(
  stack: ProjectBlueprint["stack"],
): PlatformSurface {
  return (
    stack.surface ??
    inferPlatformSurface({
      presetId: stack.presetId,
      hasUi: stack.hasUi,
      framework: stack.framework,
      deployment: stack.deployment,
    })
  );
}

export const clarificationOptionSchema = z.object({
  id: nonEmptyString,
  label: nonEmptyString,
  description: nonEmptyString,
  recommended: z.boolean(),
});

export const clarificationQuestionSchema = z
  .object({
    id: nonEmptyString,
    topic: nonEmptyString,
    question: nonEmptyString,
    whyItMatters: nonEmptyString,
    options: z.array(clarificationOptionSchema).min(2).max(5),
    allowCustomInput: z.boolean().default(true),
  })
  .superRefine((question, ctx) => {
    const recommendedCount = question.options.filter(
      (opt) => opt.recommended,
    ).length;
    if (recommendedCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["options"],
        message: "Each clarification card must have exactly one recommended option.",
      });
    }
  });

export const clarificationRoundSchema = z.object({
  // WHY: Google Gemini's response_schema only permits enum on TYPE_STRING (never numbers).
  // z.union([z.literal(1), z.literal(2)]) produced numeric enum [1, 2] and 400 errors on Gemini.
  roundNumber: z
    .number()
    .int()
    .min(1)
    .max(2)
    .refine((n): n is 1 | 2 => n === 1 || n === 2, {
      message: "roundNumber must be 1 or 2.",
    }),
  summary: nonEmptyString,
  detectedDecisions: z.array(nonEmptyString),
  questions: z.array(clarificationQuestionSchema).max(6),
});

export type ClarificationOption = z.infer<typeof clarificationOptionSchema>;
export type ClarificationQuestion = z.infer<typeof clarificationQuestionSchema>;
export type ClarificationRound = z.infer<typeof clarificationRoundSchema>;

export function slugifyProjectName(name: string): string {
  const normalized = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized.length >= 2 ? normalized.slice(0, 64) : "my-project";
}

function defaultFoldersForPreset(presetId: StackPresetId): string[] {
  switch (presetId) {
    case "nextjs-supabase":
    case "nextjs-insforge":
      return [
        "src/app/ — Next.js App Router pages, layouts, and thin route handlers",
        "src/components/ — Reusable UI primitives and presentational components",
        "src/features/ — Domain modules (business logic, validation, server actions/queries)",
        "src/services/ — Provider adapters (database, auth, storage, billing, email)",
        "src/lib/ — Shared pure utilities, types, and constants",
      ];
    case "python-fastapi":
      return [
        "app/api/ — FastAPI routers, request/response schemas, dependency injection",
        "app/domain/ — Core business services, invariants, and authorization rules",
        "app/adapters/ — SQLAlchemy repositories, migrations, and external API clients",
        "tests/ — Pytest unit and integration suites",
      ];
    case "expo-supabase":
      return [
        "app/ — Expo Router screens and navigation layouts",
        "components/ — Reusable React Native UI components",
        "features/ — Domain logic, hooks, and offline/state coordination",
        "services/ — Supabase client, SecureStore auth, and external adapters",
      ];
    case "tauri-desktop":
      return [
        "src/ — React desktop views, custom UI primitives, and typed IPC client",
        "src/features/ — Client-side view-models and local workflow state",
        "src-tauri/src/commands/ — Thin Tauri IPC command handlers",
        "src-tauri/src/domain/ — Core Rust business logic and SQLite repositories",
      ];
    case "node-cli":
      return [
        "src/cli.ts — CLI entrypoint, Commander subcommand registration, and exit handling",
        "src/commands/ — Thin CLI command adapters (interactive prompts + `--json` flags)",
        "src/domain/ — Pure CLI business logic, file transforms, and state rules",
        "tests/ — Isolated temp-directory CLI integration tests",
      ];
    case "go-api":
      return [
        "cmd/server/ — Application entrypoint and wiring",
        "internal/http/ — HTTP handlers, middleware, and request validation",
        "internal/domain/ — Business services and domain types",
        "internal/store/ — PostgreSQL queries (pgx) and migrations",
      ];
    case "custom":
      return [
        "src/ — Application entrypoints and transport handlers",
        "src/domain/ — Business rules, permissions, and domain models",
        "src/services/ — Database and third-party provider adapters",
        "tests/ — Automated unit and integration verification",
      ];
  }
}

function defaultContentionPathsForPreset(presetId: StackPresetId): string[] {
  switch (presetId) {
    case "nextjs-supabase":
    case "nextjs-insforge":
      return [
        "Database migrations & RLS policy files",
        "src/app/layout.tsx and shared navigation shell",
        "Shared session/authorization resolver in src/features/auth/ or src/lib/",
        "package.json & shared database TypeScript types",
      ];
    case "python-fastapi":
      return [
        "alembic/versions/ database migrations",
        "app/main.py router registration & dependency wiring",
        "Shared Pydantic base schemas and auth dependencies",
        "pyproject.toml",
      ];
    case "expo-supabase":
      return [
        "app/_layout.tsx root navigation & session gate",
        "app.json / eas.json native configuration",
        "services/supabase/ & SecureStore auth token manager",
        "Database migrations & shared TypeScript types",
      ];
    case "tauri-desktop":
      return [
        "src-tauri/src/lib.rs & tauri.conf.json command/capability registration",
        "SQLite migrations & shared Rust/TypeScript IPC contract types",
        "Root desktop window shell & global shortcut/menu wiring",
      ];
    case "node-cli":
      return [
        "src/cli.ts root subcommand & global flag registry",
        "Shared config/state file schema & exit-code constants",
        "package.json bin map & build config",
      ];
    case "go-api":
      return [
        "cmd/server/main.go router & middleware wiring",
        "SQL migration files & shared store interfaces",
        "go.mod / go.sum",
      ];
    case "custom":
      return [
        "Database schema & migration files",
        "Application entrypoint / router / root shell",
        "Shared auth middleware & shared domain types",
      ];
  }
}

export interface PresetBlueprintSeed {
  projectName: string;
  tagline: string;
  overview: string;
  presetId: StackPresetId;
  builderProfile: BuilderProfileId;
  agentTargets: AgentTargetId[];
  inspirationSources?: string[];
}

export function createBlueprintFromPreset(
  seed: PresetBlueprintSeed,
): ProjectBlueprint {
  const preset = STACK_PRESETS[seed.presetId];
  const slug = slugifyProjectName(seed.projectName);

  const blueprint: ProjectBlueprint = {
    schemaVersion: "1.0",
    project: {
      name: seed.projectName,
      slug,
      tagline: seed.tagline,
      overview: seed.overview,
      problemStatement: `Deliver ${seed.projectName} cleanly with predictable architecture, verifiable milestones, and maintainable code.`,
      targetUsers: [
        {
          role: "Primary User",
          description: `Core end user of ${seed.projectName}`,
          primaryGoals: [seed.tagline],
        },
      ],
      coreWorkflows: [
        {
          name: "Core User Journey",
          trigger: "User initiates primary workflow",
          steps: [
            "Authenticate or establish valid request context",
            "Execute validated domain action",
            "Persist state and return deterministic confirmation",
          ],
          outcome: "User accomplishes their primary goal reliably",
          edgeCases: [
            "Empty, malformed, or duplicate submissions are rejected cleanly without corrupting state.",
            "Unauthorized or cross-tenant access attempts fail closed on the server.",
          ],
          acceptanceChecks: [
            "Happy-path and error-state automated tests pass against real domain logic.",
            "Persisted state matches user-visible/API output with zero unhandled exceptions.",
          ],
        },
      ],
      businessRules: [
        "All state-changing operations enforce server-side validation and authorization.",
      ],
      assumptionsAndUnknowns: [],
      inScope: ["Core MVP workflows", "Graph-coordinated verification and review loop"],
      nonGoals: ["Unplanned v2 integrations outside the current specification"],
    },
    builderProfile: seed.builderProfile,
    agentTargets: seed.agentTargets,
    stack: {
      presetId: preset.id,
      surface: preset.surface,
      hasUi: preset.hasUi,
      language: preset.language,
      framework: preset.framework,
      ...(preset.styling ? { styling: preset.styling } : {}),
      database: preset.database,
      auth: preset.auth,
      deployment: preset.deployment,
      additionalServices: [],
      packages: preset.defaultPackages.map((pkg) => ({ ...pkg })),
    },
    architecture: {
      summary: `${seed.projectName} uses ${preset.framework} with ${preset.database} as a modular monolith with strict separation between transport/UI, domain logic, and persistence.`,
      architecturalStyle:
        "Modular monolith — prefer clear domain boundaries inside one repository over premature microservices.",
      workspaceAndAuthModel:
        "Authenticated Actor -> Workspace / Tenant Scope -> Server-Side Permission Check -> Domain Operation (`user_id` alone != tenant scope when multi-user data exists; UI checks are never authorization).",
      folderStructure: defaultFoldersForPreset(preset.id),
      systemBoundaries: [
        {
          name: "Application / Transport Boundary",
          responsibility: "Handle incoming user/API requests and input validation",
          ownsData: ["Request DTOs", "Session context"],
          forbiddenDependencies: [
            "Direct raw database queries or business rules inside UI components",
          ],
        },
        {
          name: "Domain & Service Layer",
          responsibility:
            "Enforce business invariants, server-side authorization, and provider adapters",
          ownsData: ["Core domain entities", "Audit and state records"],
          forbiddenDependencies: ["Presentation-layer components"],
        },
      ],
      dataModelEntities: [
        {
          name: "User",
          description: "Authenticated account interacting with the system",
          keyFields: ["id", "email", "role", "created_at"],
          ownershipRule:
            "Users can only access and mutate records authorized by server-side scope checks",
        },
      ],
      securityInvariants: [
        "Every private read and mutation verifies authentication and workspace/resource authorization on the server.",
        "Secrets and API keys are never committed to git, stored in memory.md, or exposed to client bundles.",
      ],
      externalIntegrations: [],
    },
    buildPlan: {
      phases: [
        {
          id: "phase-1",
          title: "Foundation Scaffold & Graphify Bootstrap",
          dependsOn: [],
          goal: "Initialize the application codebase, core config, and initial zero-credit Graphify AST index.",
          deliverables: [
            `Scaffold ${preset.framework} project structure`,
            "Configure environment template and verification commands",
            "Run initial Graphify AST indexing once source files exist",
          ],
          acceptanceChecks: [
            "Project compiles and baseline test runner executes cleanly.",
            "graphify-out/graph.json is generated from initial source files.",
          ],
          verificationGate: `${preset.verificationCommands.test} and ${preset.verificationCommands.build} pass, and graphify-out/graph.json exists.`,
        },
        {
          id: "phase-2",
          title: "Core Domain & Primary Workflows",
          dependsOn: ["phase-1"],
          goal: "Implement the core data model, authorization rules, and primary user flows.",
          deliverables: [
            "Core schema/entities and service adapters",
            "Primary end-to-end user workflows",
            "Automated unit and integration tests",
          ],
          acceptanceChecks: [
            "All core workflow acceptance checks and edge cases pass.",
            "Server-side permission checks reject unauthorized requests.",
          ],
          verificationGate:
            "All automated checks pass and /review confirms zero falsified tests or broken invariants.",
        },
      ],
    },
    codeStandards: {
      namingConventions: [...preset.defaultCodeStandards.namingConventions],
      typingAndValidationRules: [
        ...preset.defaultCodeStandards.typingAndValidationRules,
      ],
      errorHandlingRules: [...preset.defaultCodeStandards.errorHandlingRules],
      testingRules: [...preset.defaultCodeStandards.testingRules],
      definitionOfDone: [
        "All required verification commands pass cleanly without skipped checks.",
        "Graphify AST index is updated (`graphify update .`) after source edits.",
        "Independent /review passes with zero unresolved blockers before updating context/progress-tracker.md.",
      ],
      verificationCommands: { ...preset.verificationCommands },
    },
    ...(preset.hasUi
      ? {
          ui: {
            designDirection:
              "Clean, neutral-first, content-focused interface with selective brand emphasis, generous whitespace, and unmistakable primary actions.",
            componentLibrary: preset.styling ?? "Tailwind CSS + shadcn/ui",
            tokens: {
              primaryColor:
                "Selective brand primary accent for primary CTAs and active states",
              neutralPalette:
                "Clean neutral surface scale (avoid covering every surface in brand color)",
              accentColor:
                "High-contrast semantic status colors (emerald, amber, rose)",
              fontSans: "Geist / Inter / system-ui sans-serif",
              fontMono: "Geist Mono / JetBrains Mono / ui-monospace",
              radiusScale:
                "Rounded-xl cards (0.75rem) and rounded-lg controls (0.5rem)",
            },
            interactionRules: [
              "Every async action shows explicit loading, empty, success, and recoverable error states.",
              "Destructive or high-impact actions require clear confirmation before executing.",
            ],
            responsiveBreakpoints: [
              "Restructure layouts intentionally for mobile (375px), tablet (768px), and desktop (1280px+) rather than merely shrinking desktop screens.",
            ],
            accessibilityRules: [
              "All interactive controls support full keyboard navigation, semantic labels, and visible focus rings.",
              "Maintain WCAG AA contrast ratios and minimum 44px touch targets on mobile.",
            ],
            inspirationSources: (seed.inspirationSources ?? [])
              .map((s) => s.trim())
              .filter(Boolean),
          },
        }
      : {}),
    workflowConfig: {
      graphifyMode: "ast-zero-credit",
      requireFreshSubagentReview: true,
      requireAntiFalsificationAudit: true,
      sharedContentionPaths: defaultContentionPathsForPreset(preset.id),
      domainRiskChecks: [
        {
          area: "Authorization & Tenant Isolation",
          failureMode:
            "Relying on client/UI checks or unscoped user_id queries that expose unauthorized records",
          requiredCheck:
            "Verify server-side auth and ownership/scope enforcement on every read and mutation.",
        },
        {
          area: "Boundary & Edge-Case Handling",
          failureMode:
            "Empty inputs, long strings, duplicate clicks, or network failures causing corrupt state or broken UI",
          requiredCheck:
            "Test empty, boundary, duplicate, and failure cases alongside the happy path.",
        },
      ],
      companionSkills: UNIVERSAL_COMPANION_SKILLS.map((skill) => ({ ...skill })),
    },
    gitignoreExtras: [...preset.gitignorePatterns],
  };

  return projectBlueprintSchema.parse(blueprint);
}
