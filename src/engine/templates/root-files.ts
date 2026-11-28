import {
  AGENT_TARGETS,
  BUILDER_PROFILES,
  resolveAgentLayout,
  type ProjectBlueprint,
} from "@/domain";
import type { GeneratedFile } from "../types";

function renderBulletList(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

export function buildAgentBootstrapPrompt(blueprint: ProjectBlueprint): string {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const installCommands = blueprint.workflowConfig.companionSkills.map(
    (skill) => `- ${skill.name}: \`${skill.installCommand}\` — ${skill.purpose}`,
  );

  const teachingLine =
    blueprint.builderProfile === "first-time"
      ? "Explain every step in plain, everyday English (no unexplained jargon) so I can follow along and learn how my app is being built."
      : blueprint.builderProfile === "intermediate"
        ? "Give me a clear plain-English summary paired with concise architectural reasoning."
        : "Keep communication concise, high-signal, and grounded in concrete command output and file paths.";

  return [
    `I just opened this Graph Engineering workspace for **${blueprint.project.name}** (\`${blueprint.project.slug}\`).`,
    "",
    "Please run this one-time setup before writing any application code:",
    "1. Read `AGENTS.md`, then read `context/project-overview.md`, `context/architecture.md`, `context/build-plan.md`, `context/code-standards.md`, and `context/graph-system.md`.",
    "2. Install these required companion skills for this project:",
    ...installCommands,
    "3. For Graphify, also ensure the local Python package (`graphifyy`) is installed so zero-credit AST indexing (`graphify update .` and `graphify query`) works once Phase 1 source files exist. If Python is missing on my machine, guide me through installing it step by step.",
    "4. Confirm all local workflow skills in `.agents/skills/` are visible and ready.",
    `5. ${teachingLine}`,
    "6. Now enter `/graph` for **Phase 1** from `context/build-plan.md`: have `/graph` invoke `/architect` to draft the Phase 1 blueprint in `context/blueprints/` and pause for my explicit approval—then once I approve, `/graph` will drive implementation, Graphify indexing, and independent `/review` automatically.",
    "",
    `Builder profile: ${profile.label}.`,
  ].join("\n");
}

export function renderStartHereMd(blueprint: ProjectBlueprint): string {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const targetNames = layout.targets
    .map((id) => AGENT_TARGETS[id].name)
    .join(", ");
  const bootstrapPrompt = buildAgentBootstrapPrompt(blueprint);

  const uiRow = blueprint.stack.hasUi
    ? [
        "| `context/ui-tokens.md` & `context/ui-rules.md` | Durable visual foundations, layout hierarchy, responsive & accessibility rules |",
        "| `context/ui-registry.md` _(Living Ledger)_ | Starts empty; populated by `/imprint` only after reusable UI components are built, reviewed, and approved |",
        "| `/imprint` & `/ui-refine` | Register proven UI patterns and run structured post-functional UI refinement passes |",
      ].join("\n")
    : "";

  const claudeNote = layout.includeClaudeMd
    ? "\n- `CLAUDE.md` is strictly `@AGENTS.md` and `.claude/skills/` mirrors `.agents/skills/` so Claude Code and T3 Code never drift from `AGENTS.md`."
    : "";

  return `# Start Here — ${blueprint.project.name}

> **${blueprint.project.tagline}**
>
> Configured for **${targetNames}** | Builder Profile: **${profile.label}**

Welcome! This folder is a complete, interconnected **Graph Engineering** setup tailored to **${blueprint.project.name}**. Instead of manually chaining prompts or carrying context between chats, **\`/graph\` acts as your single coordinator**.

## Step 1: Open This Folder in Your Coding Agent

Open the \`${blueprint.project.slug}/\` folder directly in **${targetNames}**.

## Step 2: Paste This One-Time Setup Prompt Into Your Agent Chat

Copy the entire block below and send it as your first message. Your agent will install the companion skills (\`graphify\`, \`ponytail\`, and any stack skills), verify your setup, and start **Phase 1** through \`/graph\`.

\`\`\`markdown
${bootstrapPrompt}
\`\`\`

## How You Work Day-to-Day (\`/graph\` Is Your Front Door)

You do **not** have to manually babysit every step. Just start requests with **\`/graph\`**:
1. **Tell \`/graph\` what to build or fix:** e.g., \`/graph Start Phase 2 from context/build-plan.md\` or \`/graph Fix the checkout validation bug\`.
2. **Proportional Planning:** For tiny isolated fixes, \`/graph\` executes and verifies directly. For features or phases, \`/graph\` invokes \`/architect\` and pauses **only** where your human judgment belongs: **approving scope & the blueprint**.
3. **Automated Execution & Self-Healing Loop:** Once you approve, \`/graph\` schedules bounded tasks, updates zero-credit Graphify AST (\`graphify update .\`), runs fresh-context \`/review\`, returns *only* failed units for repair, updates \`context/progress-tracker.md\`, and saves any hard-won bug lessons in \`context/lessons.md\`.
4. **Pause or Switch Agents Anytime:** Run \`/remember save\` before closing and \`/remember restore\` in a new session.

## Durable Context vs. Living Ledgers

| File or Skill | Role & Ownership |
|---|---|
| \`AGENTS.md\` | Thin context router, authority order, selective context-loading rules, and Graphify contract |
| \`context/project-overview.md\` | Dynamically scaled product purpose, roles, business rules, workflows, edge cases & acceptance checks |
| \`context/architecture.md\` | Structural boundaries, folder layout, workspace/auth model, and security invariants |
| \`context/build-plan.md\` | Intended milestone sequence & phase acceptance gates (expand active phases via \`/graph\` → \`/architect\`) |
| \`context/code-standards.md\` | Language/framework implementation rules + exact verification commands |
| \`context/library-docs.md\` | Approved stack packages, provider adapter boundaries, and dependency policy |
| \`context/graph-system.md\` | Graph coordination principles, task contracts, failed-unit repair loop, and single-owner persistence |
| \`context/progress-tracker.md\` _(Living Ledger)_ | Starts at Day 0; updated only after implementation passes \`/review\` + Graphify verification |
| \`context/lessons.md\` _(Living Ledger)_ | Starts at Day 0; captures compact \`Rule / Evidence / Applies To\` lessons from real defects so mistakes never repeat |
| \`memory.md\` _(Living Handoff)_ | Temporary session continuity managed via \`/remember save\` and \`/remember restore\` |
${uiRow ? `${uiRow}\n` : ""}| \`/graph\` | **Primary entry spine** — coordinates \`/architect\`, bounded workers, \`.graph/runs/\`, \`/review\`, repairs, and lessons |
| \`/architect\` | Produces approval-gated feature blueprints & dependency tables under \`context/blueprints/\` |
| \`/review\` | Read-only independent assessor: checks blueprint match, stack commands, Graphify truth & Anti-Falsification |
| \`/remember\` | Saves or restores concise, secret-free session handoffs in \`memory.md\` |
| \`/performance-review\` | Evidence-driven \`measure → diagnose → propose → implement → remeasure → keep/revert\` loop |${claudeNote}
`;
}

export function renderAgentsMd(blueprint: ProjectBlueprint): string {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const { verificationCommands } = blueprint.codeStandards;

  const uiContextMap = blueprint.stack.hasUi
    ? [
        "- `context/ui-tokens.md` — Visual primitives, typography scale, color roles, spacing, and radii",
        "- `context/ui-rules.md` — Interface composition, navigation clarity, responsive restructuring, and state rules",
        "- `context/ui-registry.md` — Living ledger of reusable UI patterns proven in implementation (managed by `/imprint`)",
      ].join("\n")
    : "";

  const uiWorkflowBlock = blueprint.stack.hasUi
    ? `
## 7. UI Work & Post-Functional UI Refinement

For interface work, read the applicable parts of \`context/ui-tokens.md\`, \`context/ui-rules.md\`, and \`context/ui-registry.md\` alongside the active feature blueprint.
- When the user approves a lasting UI preference, record it in the right owner: \`context/ui-tokens.md\` (foundations), \`context/ui-rules.md\` (interaction/composition), the feature blueprint (local choice), or \`context/ui-registry.md\` via \`/imprint\` (implemented, reviewed, approved reusable pattern).
- **UI Refinement (\`/ui-refine\`)** is a separate, user-triggered stage *after* functional implementation and \`/review\` are complete (\`/ui-refine\` → refinement plan → approval → implementation → \`/review\` → \`/imprint\`). Never silently introduce new product behavior, permissions, or schema changes during UI refinement; return to \`/architect\` if needed.
`
    : "";

  const nextjsRuleBlock = blueprint.stack.framework
    .toLowerCase()
    .includes("next.js")
    ? `
## Framework Note — Verify Current Next.js Docs
Before using changing Next.js App Router APIs (caching, async \`params\`/\`searchParams\`, Server Actions, route handlers), verify against \`node_modules/next/dist/docs/\` (once installed) or current official Next.js documentation rather than relying on older training-data conventions.
`
    : "";

  const claudeSyncNote = layout.includeClaudeMd
    ? "\n- `CLAUDE.md` is strictly `@AGENTS.md` and `.claude/skills/` mirrors `.agents/skills/`. Never duplicate or diverge rules between them."
    : "";

  return `# ${blueprint.project.name} — Agent Instructions

This repository contains durable project context in \`context/\`.
Do not treat this file as the full project specification. Its purpose is to route agents to the right context and enforce operating invariants before changes are made.${claudeSyncNote}

---

## 1. Selective Context Loading (Start Here)

Context files in \`context/\` hold rich, comprehensive domain details—so load **only** the files relevant to the current task:
- For substantial work, read the applicable product, architecture, implementation, and lesson context.
- When sequencing or phase boundaries matter, read \`context/build-plan.md\`.
- Before planning or reviewing an area, scan \`context/lessons.md\` for any recorded pitfalls that apply to that scope.
- **Do not load unrelated context mechanically.** Read the smallest set of context needed to complete the task accurately.

## 2. Context Map

- \`context/project-overview.md\` — Product purpose, roles, business rules, workflows, edge cases, and acceptance checks
- \`context/architecture.md\` — System boundaries, folder layout, workspace/auth model, and security invariants
- \`context/build-plan.md\` — Intended milestone sequence (future milestones are NOT implementation specs; expand via \`/graph\` → \`/architect\`)
- \`context/code-standards.md\` — Implementation conventions, component/domain boundaries, and exact verification commands
- \`context/library-docs.md\` — Approved stack packages, provider adapter boundaries, and dependency policy
- \`context/graph-system.md\` — Graph coordination spine, worker task contracts, failed-unit repair loop, and state ownership
- \`context/progress-tracker.md\` — Actual completed & verified work (confirm code-state claims against Graphify)
- \`context/lessons.md\` — Evidence-backed lessons (\`Rule / Evidence / Applies To\`) captured from real defects and retries
${uiContextMap ? `${uiContextMap}\n` : ""}- \`memory.md\` — Temporary session handoff managed via \`/remember\` (never overrides durable context)

---

## 3. Authority Order (Highest to Lowest)

When instructions conflict, obey this exact hierarchy:
1. **The user's current explicit instruction.**
2. **The approved feature blueprint** in \`context/blueprints/\`.
3. **Applicable project context** (\`context/architecture.md\`, \`context/code-standards.md\`, \`context/library-docs.md\`, \`context/lessons.md\`${blueprint.stack.hasUi ? ", `context/ui-tokens.md`, `context/ui-rules.md`, `context/ui-registry.md`" : ""}).
4. **Local project workflow skills** (\`.agents/skills/*\`).
5. **External companion & specialist skills** (\`ponytail\`, \`graphify\`, and any user-installed specialists).

> **Ponytail & Specialist Alignment:** \`ponytail\` enforces anti-bloat discipline (YAGNI → reuse existing patterns → stdlib → installed packages → minimal clean code), and external design/engineering skills provide specialist capability—but they are **capabilities, not authorities**. They sit *below* \`context/code-standards.md\`${blueprint.stack.hasUi ? " and `context/ui-*`" : ""} so they never fight approved stack packages or UI libraries.

---

## 4. Builder Communication Profile (${profile.label})

${renderBulletList(profile.agentCommunicationRules)}

---

## 5. Codebase Lookup — Compulsory Zero-Credit Graphify First

Once Phase 1 scaffolds the initial application source files, this project maintains a local AST knowledge graph in \`graphify-out/\`:
1. **Day-0 Safe Bootstrap:** Immediately after Phase 1 creates the first source files, initialize Graphify so \`graphify-out/graph.json\` exists.
2. **Query Before Reading Blindly:** When \`graphify-out/graph.json\` exists, answer codebase structure/relationship questions via \`graphify query "<question>"\`, \`graphify path "<A>" "<B>"\`, or \`graphify explain "<concept>"\`.
3. **Zero-Credit AST Updates:** After modifying code files in any session, run \`graphify update .\` (local AST-only — **0 API tokens / $0**).
4. **Routing by Question Type:**
   - *How does the code currently work / what calls what / where is X?* → **Graphify** (\`graphify query\`)
   - *What should the product do, what was approved, and why?* → \`context/project-overview.md\` + approved blueprint in \`context/blueprints/\`
   - *What finished and was verified?* → \`context/progress-tracker.md\`, **verified against \`graphify query\`** before relying on or updating it.

---

## 6. Graph-First Execution Spine (\`/graph\` Coordinates the Workflow)

**\`/graph\` is the primary entry point for development.** Instead of forcing the developer to manually chain skills, \`/graph\` orchestrates the entire lifecycle proportionally:

\`\`\`text
/graph (entry coordinator)
  ├─ Small isolated change → direct implementation → checks → done
  └─ Feature / phase work  → invokes /architect → pauses for user blueprint approval
                           → schedules bounded task contracts (.graph/runs/)
                           → graphify update . (0-credit AST)
                           → fresh-context /review (PASS | PASS WITH ISSUES | BLOCKED)
                           → returns ONLY failed units for targeted repair (max 3 tries, then diagnose)
                           → updates context/progress-tracker.md + records lessons in context/lessons.md
\`\`\`

- **Installed Workflow Skills (callable via \`/graph\` or directly when needed):**
  - \`/graph\` (\`.agents/skills/graph/SKILL.md\`) — Master coordinator for planning handoffs, task graphs, \`.graph/runs/\`, repairs, and lessons.
  - \`/architect\` (\`.agents/skills/architect/SKILL.md\`) — Approval-gated blueprints, edge-case acceptance checks, and task dependency tables.
  - \`/review\` (\`.agents/skills/review/SKILL.md\`) — Read-only assessor, Anti-Falsification audit, domain risk checks, and Graphify check.
  - \`/remember\` (\`.agents/skills/remember/SKILL.md\`) — Temporary session handoffs (\`/remember save\` and \`/remember restore\`).
${blueprint.stack.hasUi ? "  - `/imprint` (`.agents/skills/imprint/SKILL.md`) — Records implemented, reviewed, approved reusable UI patterns in `context/ui-registry.md`.\n  - `/ui-refine` (`.agents/skills/ui-refine/SKILL.md`) — User-triggered post-functional 5-pass UI refinement.\n" : ""}  - \`/performance-review\` (\`.agents/skills/performance-review/SKILL.md\`) — Evidence-driven \`measure → diagnose → propose → implement → remeasure → keep/revert\` workflow.
- **Branch & State Reconciliation:** Reconcile the active Git branch, working tree, \`.graph/runs/\`, and \`memory.md\` before acting. Never assume work on another branch exists here.

## Core Working Rules
- Do not invent product requirements or silently change architecture.
- Do not place core business rules or permission logic inside UI components.
- Never rely on UI hiding/disabling as authorization; enforce permissions on the server.
- Keep external providers behind adapter boundaries defined in \`context/architecture.md\` and \`context/library-docs.md\`.
- Reuse approved project patterns before creating competing alternatives.
- Do not pollute permanent \`context/*.md\` files with feature-specific details that belong in \`context/blueprints/\`.
${uiWorkflowBlock}${nextjsRuleBlock}
## Exact Stack Verification Commands
- Install: \`${verificationCommands.install}\`
- Dev: \`${verificationCommands.dev}\`
${verificationCommands.typecheck ? `- Typecheck: \`${verificationCommands.typecheck}\`\n` : ""}${verificationCommands.lint ? `- Lint: \`${verificationCommands.lint}\`\n` : ""}- Test: \`${verificationCommands.test}\`
- Build: \`${verificationCommands.build}\`

> **Final Rule:** Understand the relevant context before changing the system. When uncertain, *read the file that owns the decision instead of guessing.*
`;
}

export function renderClaudeMd(): string {
  return "@AGENTS.md\n";
}

export function renderMemoryMd(blueprint: ProjectBlueprint): string {
  return `# Memory — ${blueprint.project.name}

> Temporary session handoff file managed via \`/remember save\` and \`/remember restore\`.
> **Authority boundary:** \`memory.md\` is disposable working continuity. It NEVER overrides \`AGENTS.md\`, \`context/*\`, approved blueprints in \`context/blueprints/\`, \`.graph/runs/\`, or actual code verified via Graphify. Never store secrets, tokens, or credentials here.

**Last updated:** Day 0 (Initialized — no development session recorded yet)

## Work in Progress
- Project setup initialized for **${blueprint.project.name}** (\`${blueprint.project.slug}\`). No application source code has been written yet.

## Next Action
1. Run the one-time setup prompt in \`START-HERE.md\`.
2. Start **Phase 1** via \`/graph\` (which will invoke \`/architect\` and pause for your Phase 1 blueprint approval).
`;
}

export function renderGitignore(blueprint: ProjectBlueprint): string {
  const uniquePatterns = Array.from(
    new Set([
      ...blueprint.gitignoreExtras,
      "# Secrets & local env",
      ".env",
      ".env.*",
      "!.env.example",
      "# OS & editor noise",
      ".DS_Store",
      "Thumbs.db",
      "# Graphify temporary caches",
      "graphify-out/.cache/",
      "*.tmp",
    ]),
  );

  return `${uniquePatterns.join("\n")}\n`;
}

export function generateRootFiles(blueprint: ProjectBlueprint): {
  files: GeneratedFile[];
  bootstrapPrompt: string;
} {
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const bootstrapPrompt = buildAgentBootstrapPrompt(blueprint);

  const files: GeneratedFile[] = [
    {
      path: "START-HERE.md",
      content: renderStartHereMd(blueprint),
      kind: "root",
      description:
        "Plain-English /graph-first onboarding guide and one-paste Agent Bootstrap Prompt.",
    },
    {
      path: "AGENTS.md",
      content: renderAgentsMd(blueprint),
      kind: "root",
      description:
        "Thin context router, selective loading rules, /graph-first spine, and Graphify contract.",
    },
    {
      path: "memory.md",
      content: renderMemoryMd(blueprint),
      kind: "root",
      description:
        "Clean Day-0 temporary session handoff file managed by /remember.",
    },
    {
      path: ".gitignore",
      content: renderGitignore(blueprint),
      kind: "root",
      description:
        "Stack-specific ignore rules plus secret and Graphify cache exclusions.",
    },
  ];

  if (layout.includeClaudeMd) {
    files.push({
      path: "CLAUDE.md",
      content: renderClaudeMd(),
      kind: "claude-mirror",
      description:
        "Thin @AGENTS.md pointer so Claude Code and T3 Code share one single source of truth.",
    });
  }

  return { files, bootstrapPrompt };
}
