import {
  AGENT_TARGETS,
  BUILDER_PROFILES,
  STACK_PRESET_LIST,
  type AgentTargetId,
  type BuilderProfileId,
  type ProjectBlueprint,
} from "@/domain";

export interface ClarificationAnswer {
  questionId: string;
  topic: string;
  question: string;
  selectedOptionLabel: string;
  customAnswer?: string;
  rejectedOptions?: readonly string[];
  isCustomOverride?: boolean;
}

function formatStackPresetsReference(): string {
  return STACK_PRESET_LIST.filter((p) => p.id !== "custom")
    .map(
      (p) =>
        `- ${p.id}: ${p.name} (surface=${p.surface}, hasUi=${p.hasUi}) — ${p.bestFor}`,
    )
    .join("\n");
}

function formatCanonicalPresetPackagesAndCommands(hintText?: string): string {
  const presets = STACK_PRESET_LIST.filter((p) => p.id !== "custom");
  const lower = (hintText ?? "").toLowerCase();

  // Select only the 1-2 relevant presets matching the user's spec/answers so we stay
  // well under tight free-tier per-request TPM limits (e.g., Groq 8K TPM) while still
  // grounding exact package names and commands.
  const matched = lower
    ? presets.filter((p) => {
        if (p.id === "nextjs-insforge") return lower.includes("insforge");
        if (p.id === "nextjs-supabase") {
          return (
            lower.includes("supabase") ||
            (lower.includes("next") && !lower.includes("insforge"))
          );
        }
        if (p.id === "expo-supabase") {
          return lower.includes("expo") || lower.includes("react native");
        }
        if (p.id === "tauri-desktop") {
          return lower.includes("tauri") || lower.includes("desktop");
        }
        if (p.id === "node-cli") {
          return /\bcli\b|command[- ]line/.test(lower);
        }
        if (p.id === "python-fastapi") {
          return lower.includes("python") || lower.includes("fastapi");
        }
        if (p.id === "go-api") {
          return /\bgolang\b|\bpgx\b|\bgo\s+(?:api|backend|service|server)\b/.test(
            lower,
          );
        }
        return false;
      })
    : [];

  const chosen = matched.length > 0 ? matched.slice(0, 2) : presets.slice(0, 2);

  return chosen
    .map((p) => {
      const pkgs = p.defaultPackages
        .map((pkg) =>
          pkg.officialDocsUrl
            ? `${pkg.name} (${pkg.officialDocsUrl})`
            : pkg.name,
        )
        .join(", ");
      const cmds = p.verificationCommands;
      return `- ${p.id} (surface=${p.surface}, hasUi=${p.hasUi}): packages=[${pkgs}] | cmds: install="${cmds.install}", dev="${cmds.dev}", typecheck=${cmds.typecheck ? `"${cmds.typecheck}"` : "null"}, lint=${cmds.lint ? `"${cmds.lint}"` : "null"}, test="${cmds.test}", build="${cmds.build}"`;
    })
    .join("\n");
}

function formatInspirationSources(
  sources?: readonly string[],
): string {
  if (!sources || sources.length === 0) {
    return "None provided.";
  }
  return sources.map((item) => `- ${item}`).join("\n");
}

function formatAnswers(answers: readonly ClarificationAnswer[]): string {
  if (answers.length === 0) {
    return "No prior clarification answers yet.";
  }
  return answers
    .map((a, idx) => {
      const choice =
        a.isCustomOverride && a.customAnswer?.trim()
          ? `${a.customAnswer.trim()} [USER CUSTOM OVERRIDE]`
          : a.customAnswer?.trim()
            ? `${a.selectedOptionLabel} (Note: ${a.customAnswer.trim()})`
            : a.selectedOptionLabel;
      const rejectedLine =
        a.rejectedOptions && a.rejectedOptions.length > 0
          ? `\n   - EXPLICITLY REJECTED BY USER (DO NOT USE): ${a.rejectedOptions.join(" | ")}`
          : "";
      return `${idx + 1}. [${a.topic}] ${a.question}\n   - CHOSEN BY USER (MUST HONOR EVERYWHERE): ${choice}${rejectedLine}`;
    })
    .join("\n");
}

export function buildAnalyzeSpecPrompt(params: {
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  roundNumber: 1 | 2;
  previousAnswers?: readonly ClarificationAnswer[];
  inspirationSources?: readonly string[];
}): { system: string; prompt: string } {
  const profile = BUILDER_PROFILES[params.builderProfile];
  const targets = params.agentTargets
    .map((id) => AGENT_TARGETS[id].name)
    .join(", ");

  const toneDirective =
    params.builderProfile === "first-time"
      ? "Write every question, option label, description, and whyItMatters sentence in warm, plain everyday English with zero unexplained jargon or acronyms (NEVER use raw acronyms like BaaS, ORM, SSR, RLS, or CDN without plain-English explanation). Favor beginner-friendly managed platforms with generous free tiers."
      : params.builderProfile === "intermediate"
        ? "Write clear plain-English explanations paired with standard engineering terms and practical trade-offs across popular modern platforms."
        : "Be concise and high-signal; focus strictly on unresolved architectural, scope, or edge-case trade-offs. Offer concrete senior-level stacks—including power-user or self-hosted options when relevant (e.g., Neon Postgres + Drizzle, Supabase with RLS, Convex, self-hosted Postgres + Prisma, Cloudflare R2/Workers)—with crisp engineering trade-offs (latency, schema/migration control, RLS, vendor lock-in, idempotency).";

  const roundRules =
    params.roundNumber === 1
      ? `- Ask 3–4 focused, high-impact questions in Round 1 (never more than 5). Put foundational stack choices (backend/database, hosting, email/payments if needed) FIRST, followed by core product choices.
- CONCRETE REAL-WORLD CHOICES RULE: Whenever a question asks about an independent technology or service (backend/database, email, analytics, payments, hosting), EVERY option MUST name a concrete, widely recognizable real-world platform or tool suited to this project (e.g., Supabase, InsForge, Convex, Firebase, Resend, Vercel, Stripe, Paystack, Cloudflare R2, FastAPI) paired with a crisp plain-English trade-off. NEVER offer abstract textbook categories like "Relational SQL vs. Document NoSQL" or "Static site + serverless vs. Full Node/Express server".
- STRICT ROUND 1 CROSS-QUESTION NEUTRALITY (CRITICAL — DO NOT VIOLATE):
  * Question 1 (Backend/Database) SHOULD name concrete backend platforms (e.g., Supabase vs. InsForge vs. Convex).
  * NO OTHER question in Round 1 (such as Auth/Login, File/Media Storage, Search, or Background Jobs) may mention, assume, or hardcode ANY backend vendor from Question 1!
  * WRONG in Round 1 Q2–Q4: "Supabase Storage", "Supabase Auth", "Supabase email & password", "InsForge Storage", "Convex Auth".
  * RIGHT in Round 1 Q2–Q4: Use "Built-in storage from your chosen backend" (alongside standalone services like Cloudflare R2, AWS S3, or Cloudinary), or "Email & password login" vs. "Magic link", OR save backend-dependent questions for Round 2 once Q1 is locked in.`
      : `- You are in Round 2 of 2. Treat EVERY item in Previous Clarification Answers as a LOCKED decision.
- Tailor 100% of follow-up questions, option labels, and descriptions strictly to the user's locked stack (for example, if they chose InsForge + Vercel, ONLY reference InsForge Auth / InsForge functions / Vercel — NEVER mention Supabase or any unchosen vendor anywhere!).
- Keep every option concrete and recognizable (name real platforms/tools or clear product behaviors — never abstract textbook jargon like "Relational SQL vs. NoSQL").
- Ask only 1–3 high-value follow-up questions that depend on their Round 1 choices (return an empty questions array if everything important is already clear).`;

  const system = `You are a Principal Software Architect designing a customized Graph Engineering AI development workflow.
Your job is to inspect a user's project specification, separate observable/stated facts from assumptions and unknowns, and identify ONLY the genuinely missing product or technical decisions needed to produce a complete, coherent ProjectBlueprint.

Rules:
${roundRules}
- NEVER ask about something the specification or Previous Clarification Answers already explicitly decided. List already-decided items under detectedDecisions.
- Every question must be formatted as a clickable choice card with 2–4 concrete options and EXACTLY ONE option marked recommended: true.
- Keep copy ultra-scannable for mobile & desktop: whyItMatters must be 1 crisp sentence (under ~18 words), and each option description must be 1 short line (under ~14 words).
- Match the platform surface to the project: web (Next.js + Supabase/InsForge), mobile (Expo + Supabase), desktop (Tauri + React), CLI (Node/TypeScript CLI), or backend API (Python FastAPI / Go). For unspecified web apps, recommend beginner-friendly, AI-friendly, generous-free-tier stacks (Next.js + TypeScript + Tailwind/shadcn + Supabase). If the spec mentions InsForge, Python/FastAPI, Expo, Tauri, Electron, Swift/Kotlin, Go, or a CLI tool, honor it cleanly.
- ${toneDirective}

Curated stack presets for reference:
${formatStackPresetsReference()}`;

  const prompt = `Builder Profile: ${profile.label}
Target Coding Agents: ${targets}
Clarification Round: ${params.roundNumber} of 2

Optional Design Inspiration URLs / Style Notes:
${formatInspirationSources(params.inspirationSources)}

Project Specification:
"""
${params.specText}
"""

LOCKED USER DECISIONS FROM PREVIOUS ROUND (HIGHEST AUTHORITY — OVERRIDES SPECIFICATION):
${formatAnswers(params.previousAnswers ?? [])}

Analyze the specification and produce the ClarificationRound JSON.`;

  return { system, prompt };
}

export function buildGenerateBlueprintPrompt(params: {
  specText: string;
  builderProfile: BuilderProfileId;
  agentTargets: readonly AgentTargetId[];
  clarificationAnswers: readonly ClarificationAnswer[];
  inspirationSources?: readonly string[];
  compactBudget?: boolean;
}): { system: string; prompt: string } {
  const profile = BUILDER_PROFILES[params.builderProfile];
  const targets = params.agentTargets
    .map((id) => `${id} (${AGENT_TARGETS[id].name})`)
    .join(", ");

  const compactDirective = params.compactBudget
    ? `\n- COMPACT JSON BUDGET (CRITICAL FOR GROQ FREE TIER): Keep every string concise (1 short sentence, under ~18 words) and cap repetitive lists (4–6 coreWorkflows, 4–6 buildPlan.phases, 4–6 dataModelEntities, 4–5 domainRiskChecks, 3–4 items per sub-array) so the ENTIRE JSON object finishes cleanly well under 5,500 tokens without ever truncating \`buildPlan\`, \`codeStandards\`, or \`workflowConfig\`.`
    : "";

  const system = `You are a Principal Software Architect producing ONE canonical, internally consistent ProjectBlueprint JSON.
Deterministic templates will render AGENTS.md, START-HERE.md, context/*, and .agents/skills/* directly from your JSON—so every field must agree with every other field.

AUTHORITY & USER DECISION FIDELITY LOCK (HIGHEST PRIORITY — CRITICAL):
- LOCKED USER DECISIONS (provided after the Project Specification) ALWAYS outrank and override BOTH the Project Specification AND your own defaults!
- For every user decision:
  1. Propagate CHOSEN BY USER consistently across EVERY section (project.overview, project.coreWorkflows, project.assumptionsAndUnknowns, stack.*, architecture.*, buildPlan.phases, and workflowConfig.domainRiskChecks).
  2. NEVER use, reintroduce, or default to any option listed under EXPLICITLY REJECTED BY USER (for example, if the user chose "Database cron / scheduler" and rejected "Vercel cron", NEVER write "Vercel cron" as the trigger, assumption, or phase deliverable!).
  3. If the user supplied a USER CUSTOM OVERRIDE (for example, replacing n8n with native backend functions, or swapping a database/auth tool), replace the original spec's tool completely everywhere in the blueprint.

DYNAMIC DEPTH & COMPLETE-OUTPUT BUDGET RULE (CRITICAL):
- The user's full verbatim specification is archived deterministically into \`context/source-spec.md\` for selective on-demand lookup—so your JSON MUST focus on complete structural accuracy rather than copying long prose!
- Keep every individual description, rule, step, and check crisp and information-dense (1 concise sentence per item) so that even for large multi-section PRDs you ALWAYS complete ALL top-level sections: project, stack (with real approved packages), architecture (with ALL core dataModelEntities & externalIntegrations), buildPlan (preserving ALL PRD phases), codeStandards, ui (when hasUi=true), and workflowConfig (4–6 project-specific domainRiskChecks & sharedContentionPaths).${compactDirective}
- STRUCTURAL FIDELITY RULES:
  * Preserve concrete domain invariants (pricing, limits, status enums, zero-gate rules, manual-vs-automated boundaries) concisely in project.businessRules—never claim automated API distribution for workflows the spec explicitly designates as manual/link-only.
  * When the user's specification already defines numbered phases or milestones, preserve that phase grouping in buildPlan.phases rather than reshuffling Phase 1 features into later phases.
  * BALANCED WORKFLOW COVERAGE: Include BOTH primary public/visitor read, filter, and search journeys AND primary write, admin, or background workflows in project.coreWorkflows so \`/verify\` covers the whole application surface.
- ROLE COMPLETENESS: Every distinct user role in the specification (e.g., both regular "User" AND "Admin", including admin-only powers like viewing all records, deleting listings, or assigning badges) MUST appear as its own entry in project.targetUsers, be enforced in architecture.workspaceAndAuthModel, AND have its UI/backend deliverables explicitly included in buildPlan.phases.
- BONUS & DELIVERABLE COMPLETENESS: Include any explicitly stated "(Bonus)" or stretch items from the specification (such as activity logs on records, README production hardening notes, Docker compose files, or exported workflow JSONs) in project.inScope, architecture.dataModelEntities, and buildPlan.phases unless explicitly rejected by the user.
- Capture EVERY concrete business rule in project.businessRules, separate stated facts from recommended defaults in project.assumptionsAndUnknowns, include concrete edgeCases and testable acceptanceChecks on EVERY workflow in project.coreWorkflows, and create as many richly detailed buildPlan.phases (with dependsOn, deliverables, and acceptanceChecks) as the project genuinely warrants.
- Populate workflowConfig.sharedContentionPaths (exact files/modules in THIS project where parallel agents would conflict) and 4–8 project-specific workflowConfig.domainRiskChecks (exact domain failure modes + verification checks for THIS app, e.g., tenant leakage, webhook replay, HMAC verification, idempotency, concurrency races) so the generated /graph, /architect, /verify, and /review skills are custom-built for this exact domain.

Strict consistency & ecosystem accuracy rules:
1. schemaVersion MUST be "1.0".
2. project.slug MUST be lowercase kebab-case matching /^[a-z0-9]+(?:-[a-z0-9]+)*$/.
3. builderProfile MUST be "${params.builderProfile}".
4. agentTargets MUST be exactly ${JSON.stringify(params.agentTargets)}.
5. Stack, Surface, Packages & Verification Command Truth:
   - Set stack.surface accurately to one of "web", "mobile", "desktop", "cli", or "api" matching the target platform.
   - Use ONLY real, verified package names from the Canonical Preset Reference below (plus genuine third-party SDKs explicitly needed by the spec). NEVER invent packages such as \`@insforge/db\`, \`@insforge/cli\`, \`@supabase/auth-helpers-nextjs\`, or legacy \`next/head\` on Next.js App Router.
   - For Next.js App Router projects, use \`src/app/\` cleanly (never mix legacy \`pages/\` or \`next/head\` alongside App Router; use Metadata API and \`next/script\`).
   - If the user chose InsForge, NEVER mention Supabase anywhere. If they chose Supabase, NEVER mention InsForge anywhere. Match packages, verificationCommands, gitignoreExtras, and codeStandards to the chosen language/framework.
   - VERIFICATION GATE ALIGNMENT (CRITICAL): Every \`buildPlan.phases[*].verificationGate\` MUST cite executable CLI commands using the EXACT package manager and commands declared in \`codeStandards.verificationCommands\` (e.g., \`test\` and \`build\`). Never invent undeclared scripts like \`npm run test:e2e\` or \`npm run test:integration\` unless declared, and never use a manual-only QA sign-off as the sole gate.
   - Use accurate ecosystem tools: e.g., Convex uses Vitest + \`convex-test\` (never Jest) and native \`convex/crons.ts\` scheduled jobs; n8n workflows run scheduling and SMTP/HTTP nodes natively inside \`n8n/*.json\` (do not add \`nodemailer\` to Next.js unless Next.js itself sends email directly).

Canonical Stack Presets, Verified Packages & Commands Reference:
${formatCanonicalPresetPackagesAndCommands(`${params.specText}\n${formatAnswers(params.clarificationAnswers)}`)}
6. Architecture & Verifiability depth:
   - Populate architecture.architecturalStyle, architecture.folderStructure tailored to the framework, and architecture.workspaceAndAuthModel explicitly addressing role/tenant/workspace scope.
   - Populate externalIntegrations with explicit project-owned adapterBoundary paths whenever billing, email, SMS, storage, automation engines, or AI providers are involved.
   - Include CLI-verifiable deep-module seams and load-bearing WHY/invariant comment expectations in codeStandards.
7. UI & Reference Craft consistency:
   - If the project has a user interface (web app, mobile app, desktop UI), set stack.hasUi = true and populate the full ui object.
   - Whenever the user supplies design inspiration URLs or style notes (either in the spec or in the Inspiration Sources section), preserve them verbatim in ui.inspirationSources so the generated /design-system skill can extract tokens, dual-theme contrast, custom controls, motion, and mobile ergonomics from them.
   - If the project is a headless API, CLI, or worker with no UI, set stack.hasUi = false and OMIT the ui field completely.
8. Build Plan Phase 1 MUST include scaffolding the initial application code and running the initial zero-credit Graphify AST index (\`graphify update .\`) once source files exist so \`graphify-out/graph.json\` is created (the canonical index path is ALWAYS \`graphify-out/graph.json\`, NEVER \`.graphify/ast-index.json\`).
9. workflowConfig MUST set:
   - graphifyMode: "ast-zero-credit"
   - requireAntiFalsificationAudit: true
   - companionSkills MUST include both:
     * id "graphify" (installCommand: "npx skills add safishamsi/graphify", required: true)
     * id "ponytail" (installCommand: "npx skills add DietrichGebert/ponytail", required: true)
     plus any stack-specific companion skills if helpful.
10. Tailor clarity of overview, buildPlan, and codeStandards to the Builder Profile: ${profile.label}.`;

  const prompt = `Builder Profile: ${profile.label}
Target Coding Agents: ${targets}

Optional Design Inspiration URLs / Style Notes:
${formatInspirationSources(params.inspirationSources)}

Project Specification:
"""
${params.specText}
"""

LOCKED USER DECISIONS (HIGHEST AUTHORITY — MUST OVERRIDE ANY CONFLICTING SPEC TEXT OR DEFAULTS):
${formatAnswers(params.clarificationAnswers)}

Synthesize the complete, dynamically scaled, internally consistent ProjectBlueprint JSON honoring 100% of LOCKED USER DECISIONS.`;

  return { system, prompt };
}

export function buildQuickTweakPrompt(params: {
  currentBlueprint: ProjectBlueprint;
  tweakRequest: string;
}): { system: string; prompt: string } {
  // Strip deterministic sourceContext before prompting so tweaks never burn
  // input/output tokens re-serializing the archived verbatim spec.
  const { sourceContext: _omittedSourceContext, ...leanBlueprint } =
    params.currentBlueprint;
  void _omittedSourceContext;

  const system = `You are updating an existing canonical ProjectBlueprint JSON in response to a targeted Quick-Tweak request.
Apply the user's requested change cleanly across ALL dependent sections (including stack, architecture, buildPlan, codeStandards, workflowConfig.sharedContentionPaths, and workflowConfig.domainRiskChecks) without losing or truncating any existing rich domain details.

For example:
- If the user asks to switch database/auth from Supabase to InsForge, update stack.presetId, stack.database, stack.auth, stack.packages, architecture, workflowConfig.sharedContentionPaths, and codeStandards consistently, removing all Supabase references.
- If the user asks to switch platform targets (e.g., Web to Tauri Desktop, Expo Mobile, CLI, or Headless API), update stack.presetId, stack.surface ("web" | "mobile" | "desktop" | "cli" | "api"), stack.hasUi, ui (omit when hasUi=false; populate when hasUi=true), architecture.folderStructure, and codeStandards.verificationCommands consistently.
- If the user adds or updates UI inspiration URLs or style notes, update ui.inspirationSources and ui.designDirection accordingly so /design-system and context/ui-tokens.md stay synchronized.
- If the user asks to add a billing integration (e.g., Paystack or Stripe), update stack.additionalServices, stack.packages, architecture.externalIntegrations, architecture.securityInvariants, workflowConfig.domainRiskChecks, and buildPlan.phases consistently.
- Preserve schemaVersion ("1.0"), builderProfile, agentTargets, compulsory companionSkills (graphify + ponytail), ui.inspirationSources, and stack.hasUi / ui consistency unless the tweak explicitly changes them.
- Use ONLY real, verified package names from the Canonical Preset Reference below and keep buildPlan.phases[*].verificationGate aligned with codeStandards.verificationCommands.

Canonical Stack Presets, Verified Packages & Commands Reference:
${formatCanonicalPresetPackagesAndCommands(`${leanBlueprint.stack.presetId} ${leanBlueprint.stack.framework} ${leanBlueprint.stack.database} ${params.tweakRequest}`)}`;

  const prompt = `Current ProjectBlueprint JSON:
${JSON.stringify(leanBlueprint, null, 2)}

User Quick-Tweak Request:
"${params.tweakRequest}"

Return the complete updated ProjectBlueprint JSON.`;

  return { system, prompt };
}
