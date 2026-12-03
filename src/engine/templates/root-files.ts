import {
  AGENT_TARGETS,
  BUILDER_PROFILES,
  resolveAgentLayout,
  resolveStackSurface,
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

  const inspirationLine =
    blueprint.stack.hasUi &&
    blueprint.ui?.inspirationSources &&
    blueprint.ui.inspirationSources.length > 0
      ? `5. Note my UI inspiration / design references in \`context/ui-tokens.md\` (${blueprint.ui.inspirationSources.join(", ")}): run \`/design-system\` when establishing shared UI foundations so we capture deep interaction, motion, skeleton, and custom-control craft—not just colors.`
      : null;

  const steps = [
    "1. Read `AGENTS.md`, then read `context/project-overview.md`, `context/architecture.md`, `context/build-plan.md`, `context/code-standards.md`, and `context/graph-system.md`.",
    "2. Install these required companion skills for this project:",
    ...installCommands,
    "3. For Graphify, also ensure the local Python package (`graphifyy`) is installed so zero-credit AST indexing (`graphify update .` and `graphify query`) works once Phase 1 source files exist. If Python is missing on my machine, guide me through installing it step by step.",
    "4. Confirm all local workflow skills in `.agents/skills/` (including `/graph`, `/architect`, `/verify`, `/diagnose`, `/review`, and `/remember`) are visible and ready.",
    ...(inspirationLine ? [inspirationLine] : []),
    `${inspirationLine ? "6" : "5"}. ${teachingLine}`,
    `${inspirationLine ? "7" : "6"}. Now enter \`/graph\` for **Phase 1** from \`context/build-plan.md\`: have \`/graph\` invoke \`/architect\` to draft the Phase 1 blueprint in \`context/blueprints/\` and pause for my explicit approval—then once I approve, \`/graph\` will drive implementation, Graphify indexing, and independent \`/review\` automatically.`,
  ];

  return [
    `I just opened this Graph Engineering workspace for **${blueprint.project.name}** (\`${blueprint.project.slug}\`).`,
    "",
    "Please run this one-time setup before writing any application code:",
    ...steps,
    "",
    `Builder profile: ${profile.label}.`,
  ].join("\n");
}

export function renderStartHereMd(blueprint: ProjectBlueprint): string {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const surface = resolveStackSurface(blueprint.stack);
  const targetNames = layout.targets
    .map((id) => AGENT_TARGETS[id].name)
    .join(", ");
  const bootstrapPrompt = buildAgentBootstrapPrompt(blueprint);

  const uiRow = blueprint.stack.hasUi
    ? [
        "| `context/ui-tokens.md` & `context/ui-rules.md` | Dual-theme visual tokens, custom controls, skeleton loading & motion rules |",
        "| `context/ui-registry.md` _(Living Ledger)_ | Starts empty; populated by `/imprint` only after reusable UI components are built and checked |",
        "| `/design-system`, `/imprint` & `/ui-refine` | Reference URL/screenshot design extraction, reusable UI registry, and final screen polish |",
      ].join("\n")
    : "";

  const uiCommandRow = blueprint.stack.hasUi
    ? "| `/design-system` & `/ui-refine` | Turn a website link or screenshot into a complete design system early, then polish screens after features work |"
    : "";

  const claudeNote = layout.includeClaudeMd
    ? "\n- `CLAUDE.md` is strictly `@AGENTS.md` and `.claude/skills/` mirrors `.agents/skills/` so Claude Code and T3 Code never drift from `AGENTS.md`."
    : "";

  const sourceSpecRow = blueprint.sourceContext
    ? "| `context/source-spec.md` _(Reference Archive)_ | Your verbatim original spec & locked Q&A decisions; read selectively when `/architect` plans a phase |\n"
    : "";

  return `# Start Here — ${blueprint.project.name}

> **${blueprint.project.tagline}**
>
> Platform Surface: **${surface.toUpperCase()}** | Configured for **${targetNames}** | Builder Profile: **${profile.label}**

Welcome! This folder gives your AI coding tool clear rules, a step-by-step plan, and built-in checks for **${blueprint.project.name}**—so it builds smoothly without breaking working code or forgetting what you decided.

## Step 1: Open This Folder in Your Coding Agent

Open the \`${blueprint.project.slug}/\` folder directly in **${targetNames}**.

## Step 2: Paste This One-Time Setup Prompt Into Your Agent Chat

Copy the entire block below and send it as your first message. Your agent will install the helper tools (\`graphify\`, \`ponytail\`), check the setup, and start **Phase 1** inside \`/graph\`.

\`\`\`markdown
${bootstrapPrompt}
\`\`\`

## How Your Daily Workflow Flows

\`\`\`text
1. Paste Setup Prompt  ──▶  2. /graph (Plan ─▶ Your OK ─▶ Build ─▶ Auto-Check)
                                    │
                                    ▼
                            3. /verify (Test the real running app end-to-end)
                                    │
                                    ▼
                            4. Ship  ·  /diagnose (bugs)  ·  /remember (save/rules)
\`\`\`

## What to Type (Quick Command Cheat Sheet)

| Command | When to Use It |
|---|---|
| \`/graph <what to build>\` | **Start any feature or phase** (e.g., \`/graph Start Phase 2\`). Plans first, waits for your OK, builds it, and auto-checks the code. |
| \`/verify\` | **Test the real running app:** Automatically updates your feature map and tests your booted app end-to-end via fast terminal checks (or say *"open it in the browser"* if you want a live visual walkthrough). |
| \`/diagnose <bug or slow step>\` | **Fix hard bugs or slow pages** using real before-and-after measurements instead of guesswork. |
| \`/remember rule\` | **Never repeat a correction twice:** Say *"lock this in"* or run \`/remember rule\` to turn a preference into a permanent automatic check. |
| \`/remember save\` / \`restore\` | **Pause or switch chats anytime:** Saves your exact progress before closing and picks back up in a fresh chat. |
${uiCommandRow ? `${uiCommandRow}\n` : ""}
## What Each File in This Folder Does

| File or Skill | Role & Ownership |
|---|---|
| \`AGENTS.md\` | Main instruction router, project rules, and automatic quality checks |
| \`context/project-overview.md\` | Product purpose, user roles, core workflows, edge cases & acceptance checks |
${sourceSpecRow}| \`context/architecture.md\` | Folder layout, system boundaries, auth model, and security rules |
| \`context/build-plan.md\` | Milestone-by-milestone roadmap and phase acceptance gates |
| \`context/code-standards.md\` | Coding rules, comment hygiene & exact test/build commands |
| \`context/library-docs.md\` | Approved packages and integration boundaries |
| \`context/graph-system.md\` | How \`/graph\` coordinates tasks, repairs failures, and tracks progress |
| \`context/progress-tracker.md\` _(Living Ledger)_ | Starts empty on Day 0; updated only after work passes \`/review\` |
| \`context/lessons.md\` _(Living Ledger)_ | Starts empty on Day 0; records permanent fixes from real bugs |
| \`memory.md\` _(Living Handoff)_ | Temporary session notes managed by \`/remember save\` and \`/remember restore\` |
${uiRow ? `${uiRow}\n` : ""}| \`/graph\` | **Main coordinator** — plans via \`/architect\`, builds tasks, runs \`/review\`, and repairs issues |
| \`/architect\` | Drafts approval-gated blueprints in \`context/blueprints/\` before large edits |
| \`/verify\` | Standalone real-app verifier — auto-syncs \`.agents/skills/verify/features/\` and tests the booted app |
| \`/diagnose\` | Reproduces bugs cleanly and optimizes slow code with before/after proof |
| \`/review\` | Independent final check: blueprint match, stack commands, code hygiene & honesty checks |
| \`/remember\` | Session handoffs (\`/remember save\`, \`/remember restore\`) & permanent rules (\`/remember rule\`) |${claudeNote}
`;
}

export function renderAgentsMd(blueprint: ProjectBlueprint): string {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const { verificationCommands } = blueprint.codeStandards;

  const waitWhatRule =
    blueprint.builderProfile === "first-time"
      ? '\n- **"Wait, What?" Pause Rule:** Anytime the user asks *"wait, what?"*, *"slow down"*, or *"explain that simply"*, pause code changes immediately and re-explain what just happened in plain everyday language using a concrete real-world analogy before continuing.'
      : "";

  const uiContextMap = blueprint.stack.hasUi
    ? [
        "- `context/ui-tokens.md` — Visual primitives, dual-theme contrast, typography scale, spacing, and inspiration sources",
        "- `context/ui-rules.md` — Zero-native-control rule, persistent-shell skeletons, motion curves, mobile ergonomics, and states",
        "- `context/ui-registry.md` — Living ledger of reusable UI patterns proven in implementation (managed by `/imprint`)",
      ].join("\n")
    : "";

  const uiWorkflowBlock = blueprint.stack.hasUi
    ? `
## 8. UI Craft, Reference Inspiration & Refinement

For interface work, read \`context/ui-tokens.md\`, \`context/ui-rules.md\`, and \`context/ui-registry.md\` alongside the active blueprint:
- **Reference Links & Screenshots (\`/design-system\`):** Whenever the user shares reference URLs, screenshots, mockups, or brand colors, run \`/design-system\` once to extract visible visual DNA and fill in all invisible craft gaps across **all 8 layers** (dual-theme contrast, custom non-native controls, persistent-shell skeletons, motion physics, mobile-native ergonomics, 4px rhythm, complete states, originality). Do **not** re-call \`/design-system\` automatically inside routine \`/graph\` waves.
- **Zero Native Browser Controls:** Build custom themed selects/popovers, checkboxes, search inputs, dialogs, and slim scrollbars aligned with \`context/ui-tokens.md\`.
- **UI Refinement (\`/ui-refine\`):** Run as a separate user-triggered stage *after* functional implementation and \`/review\` pass (\`/ui-refine\` → plan → approval → implementation → \`/review\` → \`/imprint\`).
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
    ? "\n- `CLAUDE.md` is strictly `@AGENTS.md` and `.claude/skills/` mirrors `.agents/skills/`. Keep all durable instructions in `AGENTS.md` and `context/`."
    : "";

  const sourceSpecSelectiveBullet = blueprint.sourceContext
    ? "\n- **Selective Reference Archive (`context/source-spec.md`):** Do **not** load `context/source-spec.md` on routine isolated edits. Consult only the relevant section(s) when `/architect` drafts a phase/feature blueprint, when `/review` audits milestone completeness, or when exact copy, pricing, field lists, or edge-case criteria are needed."
    : "";

  const sourceSpecMapLine = blueprint.sourceContext
    ? "\n- `context/source-spec.md` — Verbatim original specification & locked discovery decisions *(consult selectively during `/architect` & milestone `/review`—never load on every turn)*"
    : "";

  const sourceSpecAuthorityLine = blueprint.sourceContext
    ? "\n   - Granular details in `context/source-spec.md` supplement `context/project-overview.md` when blueprinting features, but any newer locked decision in `context/*` or approved blueprint overrides conflicting raw spec wording."
    : "";

  return `# ${blueprint.project.name} — Agent Instructions

This repository holds durable project context in \`context/\`. Route every task to the owning context files below and enforce these operating invariants before modifying code.${claudeSyncNote}

---

## 1. Selective Context Loading (Start Here)

Load **only** the \`context/\` files relevant to the current task:
- Read product, architecture, code-standards, and \`context/lessons.md\` context matching the modules you touch.
- Read \`context/build-plan.md\` when phase sequencing or milestone scope matters.${sourceSpecSelectiveBullet}
- Keep unrelated context out of the window so attention stays sharp on active requirements.

## 2. Context Map

- \`context/project-overview.md\` — Product purpose, roles, business rules, workflows, edge cases, and acceptance checks${sourceSpecMapLine}
- \`context/architecture.md\` — System boundaries, folder layout, workspace/auth model, and security invariants
- \`context/build-plan.md\` — Intended milestone sequence (expand active phases via \`/graph\` → \`/architect\`)
- \`context/code-standards.md\` — Stack conventions, CLI-verifiable seams, comment hygiene, and exact verification commands
- \`context/library-docs.md\` — Approved stack packages, provider adapter boundaries, and dependency policy
- \`context/graph-system.md\` — Graph coordination spine, worker contracts, failed-unit repair loop, and state ownership
- \`context/progress-tracker.md\` — Actual completed & verified work (confirm code-state claims against Graphify)
- \`context/lessons.md\` — Evidence-backed lessons (\`Rule / Evidence / Structural Guard / Applies To\`)
${uiContextMap ? `${uiContextMap}\n` : ""}- \`memory.md\` — Temporary session handoff managed via \`/remember\` (subordinate to durable \`context/\`)

---

## 3. Authority Order (Highest to Lowest)

1. **The user's current explicit instruction.**
2. **The approved feature blueprint** in \`context/blueprints/\`.
3. **Applicable project context** (\`context/architecture.md\`, \`context/code-standards.md\`, \`context/library-docs.md\`, \`context/lessons.md\`${blueprint.stack.hasUi ? ", `context/ui-tokens.md`, `context/ui-rules.md`, `context/ui-registry.md`" : ""}).${sourceSpecAuthorityLine}
4. **Local project workflow skills** (\`.agents/skills/*\`).
5. **External companion skills** (\`ponytail\`, \`graphify\`, and user-installed specialists).

> **Ponytail & Specialist Alignment:** \`ponytail\` enforces anti-bloat discipline (YAGNI → reuse existing patterns → stdlib → installed packages → minimal clean code) underneath \`context/code-standards.md\`${blueprint.stack.hasUi ? " and `context/ui-*`" : ""}.

---

## 4. Builder Communication Profile (${profile.label})

${renderBulletList(profile.agentCommunicationRules)}${waitWhatRule}

---

## 5. Codebase Lookup — Compulsory Zero-Credit Graphify First

1. **Day-0 Bootstrap:** Right after Phase 1 creates the first source files, initialize Graphify so \`graphify-out/graph.json\` exists.
2. **Query Before Reading Blindly:** When \`graphify-out/graph.json\` exists, answer structural/call-graph questions via \`graphify query "<question>"\`, \`graphify path "<A>" "<B>"\`, or \`graphify explain "<concept>"\`.
3. **Zero-Credit AST Sync:** After modifying source files, run \`graphify update .\` (local AST-only — **0 API tokens / $0**).
4. **Verify Progress Claims:** Confirm \`context/progress-tracker.md\` claims against \`graphify query\` before relying on or updating them.

---

## 6. Graph-First Execution Spine (\`/graph\` Coordinates the Workflow)

**\`/graph\` is the primary entry point for development.** It routes work proportionally and keeps routine verification credit-efficient:

\`\`\`text
/graph (entry coordinator)
  ├─ Small isolated change → implement at clean seam → CLI checks → graphify update . → done
  └─ Feature / phase work  → invokes /architect → pauses for user blueprint approval
                           → schedules bounded task contracts (.graph/runs/)
                           → graphify update . (0-credit AST)
                           → fresh-context /review (CLI-fast checks + Anti-Falsification)
                           → returns ONLY failed units for repair (max 3 tries, then /diagnose)
                           → locks defect lessons into structure + updates context/progress-tracker.md
\`\`\`

- **Installed Workflow Skills:**
  - \`/graph\` (\`.agents/skills/graph/SKILL.md\`) — Master coordinator for blueprints, task graphs, \`.graph/runs/\`, repairs, and trust ratchet.
  - \`/architect\` (\`.agents/skills/architect/SKILL.md\`) — Approval-gated blueprints with CLI-verifiable seams and task dependency tables.
  - \`/verify\` (\`.agents/skills/verify/SKILL.md\`) — Standalone real-app verifier: auto-syncs \`.agents/skills/verify/features/README.md\` and drives the booted app end-to-end via fast terminal checks (or live window when requested).
  - \`/diagnose\` (\`.agents/skills/diagnose/SKILL.md\`) — Tight red-loop bug diagnosis + \`measure → fix → remeasure\` performance optimization.
  - \`/review\` (\`.agents/skills/review/SKILL.md\`) — Read-only assessor auditing CLI checks, domain risks, comment/UI craft, and Anti-Falsification.
  - \`/remember\` (\`.agents/skills/remember/SKILL.md\`) — Session handoffs (\`/remember save\`, \`/remember restore\`) and permanent rule lock (\`/remember rule\`).
${blueprint.stack.hasUi ? "  - `/design-system` (`.agents/skills/design-system/SKILL.md`) — Deep 8-layer UI/UX craft extraction from reference URLs or brand specs.\n  - `/imprint` (`.agents/skills/imprint/SKILL.md`) — Records implemented, reviewed, approved reusable UI patterns in `context/ui-registry.md`.\n  - `/ui-refine` (`.agents/skills/ui-refine/SKILL.md`) — User-triggered post-functional 5-pass UI refinement.\n" : ""}
---

## 7. Mandatory Compounding Trust Ratchet & 2-Strike Correction Rule

Every bug fix, \`/review\` repair, or repeated user instruction (*"stop doing…", "always…", "I told you…", "lock this in"*) MUST make this repository mechanically more reliable before you end your turn. Ask: **"If the next run makes this exact mistake tomorrow, what automated wall catches it first?"**

1. **Encode in Structure First (Inverse Pyramid of Trust):**
   - *Level 1 (Types & Schemas):* Make illegal states unrepresentable in types, Zod/Pydantic schemas, or DB constraints/RLS.
   - *Level 2 (Lint / Structural Check):* Add a lint rule, shared wrapper primitive, or fast structural test assertion.
   - *Level 3 (Behavioral Seam Test):* Add a deterministic CLI regression test against real behavior (never mock-only assertions).
2. **Pin Judgment Rules in Context:** Record human-judgment or convention rules in the owning file (\`context/code-standards.md\`, \`context/architecture.md\`${blueprint.stack.hasUi ? ", `context/ui-rules.md`" : ""}) plus a compact entry in \`context/lessons.md\`.
3. **Confirm to the User:** State in one line: *\`Locked in permanently: [structural guard + owning context file].\`*

## Core Working Rules
- Keep business rules, state machines, and authorization in server/domain modules with CLI-testable seams—never inside UI components.
- Enforce authentication and tenant/ownership permissions on the server on every private read and write.
- Keep external SDKs behind project-owned adapters defined in \`context/architecture.md\` and \`context/library-docs.md\`.
- Write clean, self-explanatory code: **omit narration/rationalization comments**, and write concise **\`WHY\` / invariant comments** wherever types alone cannot express a critical safeguard or constraint (\`context/code-standards.md\`).
- **Post-Plan Evolution, New Skills & MCP Tools:** \`context/build-plan.md\` covers initial v1 milestones only—beyond those phases, \`/graph <any new feature>\` continues indefinitely via \`context/blueprints/<feature-slug>.md\`. Whenever user-approved work promotes a former v1 non-goal, adds a new data entity/service/package, or installs an external skill or MCP tool, update the owning \`context/*\` file (\`context/project-overview.md\`, \`context/architecture.md\`, \`context/library-docs.md\`) in the same wave${layout.includeClaudeMd ? " and keep `.claude/skills/` synced with `.agents/skills/`" : ""} so durable docs never drift behind live code.
- Reconcile active Git branch, working tree, \`.graph/runs/\`, and \`memory.md\` before acting.
${uiWorkflowBlock}${nextjsRuleBlock}
## Exact Stack Verification Commands
- Install: \`${verificationCommands.install}\`
- Dev: \`${verificationCommands.dev}\`
${verificationCommands.typecheck ? `- Typecheck: \`${verificationCommands.typecheck}\`\n` : ""}${verificationCommands.lint ? `- Lint: \`${verificationCommands.lint}\`\n` : ""}- Test: \`${verificationCommands.test}\`
- Build: \`${verificationCommands.build}\`

> **Final Rule:** Consult the file that owns a decision before changing the system, and leave every touched seam easier to verify than you found it.
`;
}

export function renderClaudeMd(): string {
  return "@AGENTS.md\n";
}

export function renderMemoryMd(blueprint: ProjectBlueprint): string {
  return `# Session Memory — ${blueprint.project.name}

**Status:** Day 0 (Initialized — no active session handoff yet)
**Managed by:** \`/remember save\` and \`/remember restore\`

---

## Notes
- This file holds **temporary session-to-session handoff notes only**.
- Durable product, architecture, and coding rules live in \`context/*\`.
- Active task execution graphs live in \`.graph/runs/\`, and confirmed project progress lives in \`context/progress-tracker.md\`.
- **Security Rule:** Never store API keys, tokens, passwords, connection strings, or secrets in this file.
`;
}

export function renderGitignore(blueprint: ProjectBlueprint): string {
  const basePatterns = [
    "# Graphify local AST cache (regenerated locally at 0 token cost)",
    "graphify-out/",
    "",
    "# Environment & secrets (never commit)",
    ".env",
    ".env.*",
    "!.env.example",
    "",
    "# OS & editor files",
    ".DS_Store",
    "Thumbs.db",
  ];

  const seen = new Set(basePatterns.map((line) => line.trim()));
  const stackExtras = blueprint.gitignoreExtras.filter(
    (item) => !seen.has(item.trim()),
  );

  return [
    ...basePatterns,
    ...(stackExtras.length > 0 ? ["", "# Stack artifacts", ...stackExtras] : []),
    "",
  ].join("\n");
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
        "Plain-English quickstart with 1-click setup prompt, companion skill installs, and /graph workflow overview.",
    },
    {
      path: "AGENTS.md",
      content: renderAgentsMd(blueprint),
      kind: "root",
      description:
        "Thin context router, authority hierarchy, 2-Strike Structural Ratchet, and Graphify contract.",
    },
  ];

  if (layout.includeClaudeMd) {
    files.push({
      path: "CLAUDE.md",
      content: renderClaudeMd(),
      kind: "root",
      description:
        "Strict @AGENTS.md pointer so Claude Code and T3 Code share a single source of truth.",
    });
  }

  files.push(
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
        "Stack-appropriate gitignore protecting .env secrets and local graphify-out/ caches.",
    },
  );

  return { files, bootstrapPrompt };
}
