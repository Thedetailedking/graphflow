import type { ProjectBlueprint } from "@/domain";
import type { GeneratedFile } from "../types";

function bullets(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

function renderProjectOverview(blueprint: ProjectBlueprint): string {
  const usersSection = blueprint.project.targetUsers
    .map(
      (user) =>
        `### ${user.role}\n${user.description}\n\n**Primary Goals:**\n${bullets(user.primaryGoals)}`,
    )
    .join("\n\n");

  const workflowsSection = blueprint.project.coreWorkflows
    .map((wf, index) => {
      const edgeBlock =
        wf.edgeCases.length > 0
          ? `\n- **Observable Edge & Failure Cases:**\n${wf.edgeCases.map((e) => `  - ${e}`).join("\n")}`
          : "";
      const checksBlock =
        wf.acceptanceChecks.length > 0
          ? `\n- **Testable Acceptance Checks:**\n${wf.acceptanceChecks.map((c) => `  - [ ] ${c}`).join("\n")}`
          : "";

      return `### ${index + 1}. ${wf.name}
- **Trigger:** ${wf.trigger}
- **Steps:**
${wf.steps.map((step, i) => `  ${i + 1}. ${step}`).join("\n")}
- **Expected Outcome:** ${wf.outcome}${edgeBlock}${checksBlock}`;
    })
    .join("\n\n");

  const businessRulesSection =
    blueprint.project.businessRules.length > 0
      ? `\n## 5. Domain & Business Rules\n${bullets(blueprint.project.businessRules)}\n`
      : "";

  const assumptionsSection =
    blueprint.project.assumptionsAndUnknowns.length > 0
      ? `\n## 6. Explicit Assumptions & Open Questions (Confirm Before Locking In)\n${bullets(blueprint.project.assumptionsAndUnknowns)}\n`
      : "";

  const scopeHeadingNum =
    5 +
    (blueprint.project.businessRules.length > 0 ? 1 : 0) +
    (blueprint.project.assumptionsAndUnknowns.length > 0 ? 1 : 0);

  const sourceSpecPointer = blueprint.sourceContext
    ? " Full verbatim product wording, granular field lists, pricing, and locked discovery Q&A live in `context/source-spec.md` (consult selectively during `/architect` blueprinting or milestone `/review` rather than every routine turn)."
    : "";

  return `# ${blueprint.project.name} — Project Overview

> **${blueprint.project.tagline}**

This document owns durable product meaning, roles, business rules, observable workflows, edge cases, and scope boundaries. It scales dynamically to preserve every requirement in your specification.${sourceSpecPointer} Feature-level implementation tasks belong in approved blueprints under \`context/blueprints/\`.

---

## 1. Product Purpose
${blueprint.project.overview}

## 2. Problem Statement
${blueprint.project.problemStatement}

## 3. Target Users & Roles
${usersSection}

## 4. Core Product Workflows & Observable Acceptance Contracts
${workflowsSection}
${businessRulesSection}${assumptionsSection}
## ${scopeHeadingNum}. Scope Boundaries

### In Scope (v1)
${bullets(blueprint.project.inScope)}

### Explicit Non-Goals (Out of Scope for v1)
${bullets(blueprint.project.nonGoals)}

> Do not invent product features outside the approved scope above without an explicit user decision.
`;
}

function renderArchitecture(blueprint: ProjectBlueprint): string {
  const folderLines = blueprint.architecture.folderStructure
    .map(
      (line) =>
        `- \`${line.split(" — ")[0]}\`${line.includes(" — ") ? ` — ${line.split(" — ").slice(1).join(" — ")}` : ""}`,
    )
    .join("\n");

  const boundaries = blueprint.architecture.systemBoundaries
    .map(
      (b) =>
        `### ${b.name}\n- **Responsibility:** ${b.responsibility}\n- **Owns Data:** ${b.ownsData.length > 0 ? b.ownsData.join(", ") : "None"}\n- **Forbidden Dependencies:** ${b.forbiddenDependencies.length > 0 ? b.forbiddenDependencies.join("; ") : "None"}`,
    )
    .join("\n\n");

  const entities =
    blueprint.architecture.dataModelEntities.length > 0
      ? blueprint.architecture.dataModelEntities
          .map(
            (e) =>
              `### ${e.name}\n- **Purpose:** ${e.description}\n- **Key Fields:** \`${e.keyFields.join("`, `")}\`\n- **Ownership & Access Rule:** ${e.ownershipRule}`,
          )
          .join("\n\n")
      : "_Initial domain entities will be finalized in the Phase 1 `/architect` blueprint before migrations are written._";

  const integrations =
    blueprint.architecture.externalIntegrations.length > 0
      ? blueprint.architecture.externalIntegrations
          .map(
            (ext) =>
              `- **${ext.name}** → ${ext.purpose} _(Isolated behind adapter: \`${ext.adapterBoundary}\`)_`,
          )
          .join("\n")
      : "- Core stack providers only in v1. Any future external provider (billing, email, SMS, AI) must sit behind a project-owned service adapter.";

  const contentionList = bullets(blueprint.workflowConfig.sharedContentionPaths);

  return `# ${blueprint.project.name} — Architecture

This document defines structural boundaries, data ownership, workspace/authorization rules, shared-resource contention zones, and critical invariants. Exact package notes live in \`context/library-docs.md\`; feature-specific designs belong in \`context/blueprints/\`.

---

## 1. Selected Stack

| Layer | Choice |
|---|---|
| Language | ${blueprint.stack.language} |
| Framework | ${blueprint.stack.framework} |
${blueprint.stack.styling ? `| UI & Styling | ${blueprint.stack.styling} |\n` : ""}| Database | ${blueprint.stack.database} |
| Authentication | ${blueprint.stack.auth} |
| Hosting / Deployment | ${blueprint.stack.deployment} |
${blueprint.stack.additionalServices.length > 0 ? `| Additional Services | ${blueprint.stack.additionalServices.join(", ")} |\n` : ""}
## 2. Architectural Style & Directory Ownership

**Style:** ${blueprint.architecture.architecturalStyle}

${blueprint.architecture.summary}

**Preferred Module Layout:**
${folderLines}

> **Starting Convention (Verify Before Scaffolding):** Treat suggested folder paths, entrypoints, and config filenames as starting guidance rather than rigid literals. Before scaffolding Phase 1 or wiring a new integration, verify the current official conventions of **${blueprint.stack.framework}** (router/layout structure, config files, and SDK setup). If the official ecosystem has moved to a newer standard, adopt the current official convention and update \`context/architecture.md\` in the same task.

Business rules, state transitions, and authorization checks belong in domain/feature services—never primarily inside UI components or raw transport handlers.

## 3. Workspace, Identity & Authorization Model

${blueprint.architecture.workspaceAndAuthModel}

- Never treat hidden buttons, client-side route guards, or client role flags as security enforcement.
- Where multi-user, organization, or role-scoped data exists, scope every read and write explicitly on the server (\`authenticated user_id\` alone does not grant cross-tenant or cross-role access).

## 4. System Boundaries
${boundaries}

## 5. Core Data Model & Ownership
${entities}

## 6. Security & Data Integrity Invariants
${bullets(blueprint.architecture.securityInvariants)}

## 7. External Provider Boundaries
${integrations}

## 8. Shared-Resource & Parallel Contention Hotspots
When \`/graph\` schedules parallel tasks, two workers must **never** concurrently modify these shared resources without settling interfaces first or sequencing execution:
${contentionList}
`;
}

function renderBuildPlan(blueprint: ProjectBlueprint): string {
  const milestoneTable = blueprint.buildPlan.phases
    .map(
      (phase, idx) =>
        `| **${idx + 1}** (\`${phase.id}\`) | **${phase.title}** | ${phase.dependsOn.length > 0 ? phase.dependsOn.map((d) => `\`${d}\``).join(", ") : "—"} | ${phase.goal} | Planned |`,
    )
    .join("\n");

  const detailedPhases = blueprint.buildPlan.phases
    .map((phase, idx) => {
      const depsLine =
        phase.dependsOn.length > 0
          ? `- **Depends On:** ${phase.dependsOn.map((d) => `\`${d}\``).join(", ")}\n`
          : "";
      const checksBlock =
        phase.acceptanceChecks.length > 0
          ? `\n- **Phase Acceptance Criteria:**\n${phase.acceptanceChecks.map((c) => `  - [ ] ${c}`).join("\n")}`
          : "";

      return `### Phase ${idx + 1} — ${phase.title} (\`${phase.id}\`)
${depsLine}- **Goal:** ${phase.goal}
- **Intended Deliverables:**
${phase.deliverables.map((d) => `  - ${d}`).join("\n")}${checksBlock}
- **Verification Gate:** ${phase.verificationGate}`;
    })
    .join("\n\n");

  const uiChecklistItems = blueprint.stack.hasUi
    ? [
        "- [ ] **Complete UI States:** Loading, empty, populated, validation, and recoverable error states work cleanly without layout shift.",
        "- [ ] **Responsive & Accessible:** Verified across mobile and desktop viewports with keyboard navigation and semantic labels.",
      ].join("\n")
    : "";

  return `# ${blueprint.project.name} — Build Plan

This file records the **intended** delivery sequence across all project milestones. Actual verified progress belongs exclusively in \`context/progress-tracker.md\`.

> **Important Rule:** Future phase descriptions in this file are **not** line-by-line implementation specifications. Start each phase via \`/graph\` (which invokes \`/architect\` to produce an approved blueprint in \`context/blueprints/\`, coordinates task execution, and runs \`/review\`).

> **Day-0 Graphify Bootstrap:** Because this repository starts with zero application source files, **Phase 1** must run initial zero-credit Graphify AST indexing (\`graphify update .\`) right after scaffolding the first source files so \`graphify-out/graph.json\` exists for all subsequent work.

---

## Delivery Sequence Overview

| Phase | Milestone | Prerequisites | Intended Outcome | Initial Status |
|---|---|---|---|---|
${milestoneTable}

---

## Standard Phase Delivery Checklist

Every phase and feature must satisfy this checklist before passing \`/review\`:
- [ ] **Domain & Data Truthfulness:** Metrics, statuses, and responses reflect real persisted state—never synthetic placeholders or hardcoded pass values.
- [ ] **Server-Side Authorization:** Every private query and mutation enforces identity and ownership/role scope on the server.
${uiChecklistItems ? `${uiChecklistItems}\n` : ""}- [ ] **Technical & Graphify Verification:** Required commands in \`context/code-standards.md\` pass cleanly and \`graphify update .\` reflects the new code.

---

## Detailed Milestone Scope

${detailedPhases}
`;
}

function renderCodeStandards(blueprint: ProjectBlueprint): string {
  const { codeStandards } = blueprint;
  const cmds = codeStandards.verificationCommands;

  const uiResponsibilityBlock = blueprint.stack.hasUi
    ? `
## UI vs. Domain Ownership
UI components should primarily own presentation, local interaction state, and composition. They must **never** become the authoritative owner of:
- authorization and permission rules;
- core domain invariants or multi-step state transitions;
- raw database/provider SDK queries that bypass \`features/\` or \`services/\`.
`
    : "";

  return `# ${blueprint.project.name} — Code Standards

Implementation rules and conventions for **${blueprint.stack.language}** / **${blueprint.stack.framework}**.

> **Ponytail Anti-Bloat Discipline:** Work up Ponytail's minimalist ladder (YAGNI → inspect & reuse adjacent project code → language stdlib → already-installed packages in \`context/library-docs.md\` → minimal, readable code). When project conventions here${blueprint.stack.hasUi ? " or in `context/ui-*`" : ""} specify an approved library or pattern, this file takes precedence over generic minimalism.

---

## Engineering Mindset & CLI-Verifiable Seams
- Read the approved blueprint and inspect adjacent code before introducing new patterns.
- **Design for CLI Verifiability (Deep Modules):** Keep domain calculations, state transitions, validation schemas, and permission checks in pure functions or service modules callable directly from CLI tests—decoupled from UI click handlers—so 95% of behavior can be verified deterministically in seconds.
- **Idempotent Scripts & Migrations:** Make database migrations, seed scripts, and verification harnesses safe to run repeatedly without corrupting or duplicating state.
- Keep changes tightly scoped to the approved task; reuse single canonical types and helpers rather than introducing duplicates.

## Code Comments & Anti-Rationalization Discipline
- **Cut Narration & Slop Comments:** Write self-explanatory function, variable, and type names instead of comments that restate *what* the next line does (\`// fetch user\`, \`// set loading\`), commented-out dead code, or \`// TODO\` stubs masquerading as finished work.
- **Fix Root Causes Instead of Rationalizing:** If a block of code feels awkward enough to need an apology or workaround paragraph, refactor the underlying design instead of excusing it in a comment.
- **Write Load-Bearing \`WHY\` / Invariant Comments (Chesterton's Fence):** Add concise, high-signal comments **wherever types and names alone cannot express why a constraint exists**—security invariants, subtle ordering/race-condition guards, idempotency keys, performance bounds, or external SDK quirks—so future agent turns preserve critical safeguards.

## Naming & File Structure
${bullets(codeStandards.namingConventions)}

## Typing & Runtime Validation
${bullets(codeStandards.typingAndValidationRules)}
${uiResponsibilityBlock}
## Error Handling & Security
${bullets(codeStandards.errorHandlingRules)}

## Testing Discipline (Test Behavior, Zero Falsification)
${bullets(codeStandards.testingRules)}
- **Test Behavior, Not Mocks:** Exercise real domain/service code paths and assert observable outputs, return values, and persisted side effects—avoid hollow tests that mock out the unit under test and only assert mock call counts.

## Exact Verification Commands

| Check | Command |
|---|---|
| Install | \`${cmds.install}\` |
| Dev Server | \`${cmds.dev}\` |
| Typecheck | ${cmds.typecheck ? `\`${cmds.typecheck}\`` : "_N/A for this stack_"} |
| Lint | ${cmds.lint ? `\`${cmds.lint}\`` : "_N/A for this stack_"} |
| Automated Tests | \`${cmds.test}\` |
| Production Build | \`${cmds.build}\` |

## Definition of Done
${bullets(codeStandards.definitionOfDone)}
`;
}

function renderLibraryDocs(blueprint: ProjectBlueprint): string {
  const packageRows =
    blueprint.stack.packages.length > 0
      ? blueprint.stack.packages
          .map(
            (pkg) =>
              `| \`${pkg.name}\` | ${pkg.purpose} | ${pkg.officialDocsUrl ?? "Verify current official docs"} |`,
          )
          .join("\n")
      : "| _Standard library foundation_ | Core runtime stdlib | Official language documentation |";

  const companionRows = blueprint.workflowConfig.companionSkills
    .map(
      (skill) =>
        `| **${skill.name}** | \`${skill.installCommand}\` | ${skill.purpose} |`,
    )
    .join("\n");

  const adapterNote =
    blueprint.architecture.externalIntegrations.length > 0
      ? blueprint.architecture.externalIntegrations
          .map(
            (ext) =>
              `- **${ext.name}** → keep provider-specific SDK payloads inside \`${ext.adapterBoundary}\` so domain code depends on project-owned interfaces.`,
          )
          .join("\n")
      : `- Keep database, auth, and any third-party SDK calls behind clean service modules so swapping a provider never forces a domain or UI rewrite.`;

  return `# ${blueprint.project.name} — Library & Provider Guidance

Answers what external libraries and providers **${blueprint.project.name}** uses, and what rules apply when integrating or adding dependencies.

---

## 1. Approved Stack Packages

| Package | Role in Project | Documentation Reference |
|---|---|---|
${packageRows}

> **Verify Before Installing (Self-Healing Rule):** Treat the package names above as **suggested starting packages**, not unverified literals. Before installing any package for the first time (Phase 1 scaffold or any new integration), check the live package registry or official documentation to confirm the exact current official package name, install command, and recommended setup. If a package was renamed, deprecated, or replaced by a newer official SDK, install the current official package and update this table in \`context/library-docs.md\` in the same task. Do not swap core vendor/stack choices (e.g., database, auth, or hosting provider) without an explicit user decision.

## 2. Provider Adapter Boundaries
${adapterNote}

## 3. Companion Agent Skills

| Skill | Install Command | Purpose |
|---|---|---|
${companionRows}

## 4. Dependency Policy (Before Adding Any Package)
1. Check whether the language standard library or an already-installed package solves the problem cleanly.
2. Confirm the dependency is genuinely necessary (never add packages for trivial 10-line helpers).
3. Verify compatibility with **${blueprint.stack.framework}** and current stable release docs.
4. Surface new production dependencies in the \`/architect\` blueprint for approval before installing.

## 5. Version & Documentation Accuracy Policy
- Do **not** copy outdated API signatures, config flags, legacy filenames, or package versions from old tutorials or unverified model memory.
- When an implementation depends on external SDK behavior or framework conventions, verify against the installed package types/docs or current official documentation first.
- Whenever you discover an outdated package name, config filename, or framework convention in \`context/library-docs.md\`, \`context/architecture.md\`, or \`context/build-plan.md\`, heal the owning \`context/\` file in the same wave so future agent turns stay current.
`;
}

function renderProgressTracker(blueprint: ProjectBlueprint): string {
  return `# ${blueprint.project.name} — Progress Tracker

> **Living Ledger — Populated as Work Is Verified (Starts Empty on Day 0)**
>
> 1. This file records **only actual, verified implementation**—never planned work (which lives in \`context/build-plan.md\`).
> 2. A tracker entry or agent summary is a lead, not proof of current code state. Once \`graphify-out/graph.json\` exists, always confirm code-state claims via \`graphify query\` before relying on or updating this ledger.
> 3. Only append or mark work complete here **after** implementation passes \`/review\` with concrete command output and zero Anti-Falsification findings.

---

## Current Status

- **Day 0 — Workflow Initialized (Pre-Implementation):**
  - Project context, architecture invariants, and Graph Engineering skills are configured for **${blueprint.project.name}** (\`${blueprint.project.slug}\`).
  - Zero application source code has been written yet.
  - **Next step:** Run the bootstrap prompt in \`START-HERE.md\` to kick off **Phase 1** through \`/graph\`.

---

## Verified Entry Format (Use When Recording Completed Work)

Append newest verified milestones at the top of \`## Current Status\` using concise, factual evidence:

\`\`\`markdown
- **[Feature or Phase Title] (Complete & Verified YYYY-MM-DD):**
  - **Implemented Scope (\`path/to/files\`):**
    - Concise summary of real behavior, boundaries, and schema/routes delivered.
  - **Verification Evidence (Confirmed):**
    - Tests / Typecheck / Build commands executed and observed results.
    - \`graphify update .\` status and \`.graph/runs/<task-slug>.md\` reference (when graph-coordinated).
\`\`\`
`;
}

function renderLessonsMd(blueprint: ProjectBlueprint): string {
  return `# ${blueprint.project.name} — Confirmed Engineering Lessons

> **Living Ledger — Starts Empty on Day 0 (Managed by \`/graph\`, \`/diagnose\`, \`/review\` & \`/remember rule\`)**
>
> Captures reusable, evidence-backed lessons discovered when fixing real defects, failed verification loops, or repeated user corrections—backing the **Compounding Trust Ratchet** so **${blueprint.project.name}** gets mechanically more reliable over time.

---

## Rules for Recording Lessons
1. **Encode in Structure First:** Whenever a mistake can be prevented mechanically (type/schema constraint, lint rule, shared wrapper primitive, or automated test), implement the structural guard **first** and cite it below. Use prose alone only when human judgment is genuinely required.
2. **Evidence Required:** Record lessons only from real defects, failed \`/review\` checks, environment gotchas, or explicit user corrections—keep speculative advice and chat transcripts out.
3. **Promote Global Rules to Owning Files:** Update \`context/architecture.md\`, \`context/code-standards.md\`${blueprint.stack.hasUi ? ", or `context/ui-rules.md`" : ""} when a lesson changes permanent standards, and prune entries whose underlying code no longer exists.

## Entry Format

\`\`\`markdown
### [Short Lesson Title]
- **Rule:** [Concrete positive rule or check to enforce]
- **Evidence:** [Exact bug, regression, or user correction that triggered this]
- **Structural Guard:** [Type, schema, lint rule, wrapper, or test file enforcing this—or "Judgment-only"]
- **Applies To:** [Specific files, routes, components, or provider integrations]
\`\`\`

---

## Recorded Lessons

_No lessons recorded yet (Day 0 — pre-implementation)._
`;
}

function renderGraphSystem(blueprint: ProjectBlueprint): string {
  const uiOwnerRow = blueprint.stack.hasUi
    ? "| Implemented, approved reusable UI patterns | `context/ui-registry.md` via `/imprint` |\n"
    : "";

  return `# ${blueprint.project.name} — Graph Work Coordination

## Purpose
Eliminate manual prompt-chaining and context-carrying by making **\`/graph\` the single entry coordinator** for development. Keep ceremony proportional: small isolated changes execute directly, while multi-part features run through explicit dependency graphs, compact worker contracts, and self-healing verification loops.

## 1. \`/graph\` Entry Spine & Human Judgment Gates
1. **Reconcile Reality First:** Read \`AGENTS.md\`, relevant \`context/*\` files, \`context/lessons.md\`, active Git branch, working tree, and \`graphify query\` (once \`graphify-out/graph.json\` exists).
2. **Proportional Routing:**
   - *Small isolated fix:* Implement directly → run checks → update Graphify → done.
   - *Substantial feature or phase:* \`/graph\` invokes \`/architect\` to draft \`context/blueprints/<feature>.md\` and pauses **only** where human judgment belongs: **scope decisions, unresolved requirements, and blueprint approval**.
3. **Automated Execution After Approval:** Once approved, \`/graph\` schedules tasks, persists state in \`.graph/runs/<task-slug>.md\`, runs \`graphify update .\`, invokes independent \`/review\`, routes failed units for repair, updates \`context/progress-tracker.md\`, and records any defect lessons in \`context/lessons.md\`.

## 2. Compact Worker Task Contract
Every task dispatched by \`/graph\` must specify four explicit fields before coding begins:
- **Input:** Approved blueprint section, upstream artifacts, and relevant \`context/\` files.
- **Output:** Exact files/endpoints/components to create or update.
- **Acceptance Checks:** Observable test, build, and behavioral conditions that define "done."
- **Forbidden Scope:** What the worker must *not* touch (preventing accidental edits to neighbor modules).

## 3. Parallel Contention & Shared Resources
Independent tasks may run concurrently **only** when file ownership is disjoint (or isolated in Git worktrees) and shared contracts are settled first. Never run parallel edits against this project's contention hotspots:
${bullets(blueprint.workflowConfig.sharedContentionPaths)}

## 4. Actionable Rejections & Failed-Unit Repair Loop
When \`/review\` finds a defect, **never regenerate the whole feature**. Return **only the failed unit** with a reproducible repair packet:
- \`Failed Unit\` (task ID & file) → \`Reproducible Condition\` → \`Observed Failure\` → \`Expected Behavior\` → \`Permitted Repair Scope\` → \`Recheck (local + integration)\`.
- Cap automatic retries at **3 attempts per task**. At the limit, stop and **diagnose the root cause**—do not blindly assume the worker failed: check whether the *code*, *environment*, *requirement*, or *verification check itself* is at fault, preserve \`.graph/runs/\`, and surface options to the user.

## 5. Single-Owner Persistence

| Information | Single Owner |
|---|---|
| Durable product & engineering rules | Relevant files under \`context/\` |
| Feature-specific plans & task dependency tables | \`context/blueprints/<feature>.md\` via \`/architect\` |
| Active task states (\`pending/ready/running/blocked/failed/verified\`) | \`.graph/runs/<task-slug>.md\` via \`/graph\` coordinator |
${blueprint.stack.hasUi ? "| Global visual tokens & interface rules | `context/ui-tokens.md` & `context/ui-rules.md` |\n" : ""}${uiOwnerRow}| Confirmed project progress | \`context/progress-tracker.md\` (post-\`/review\` + Graphify check) |
| Evidence-backed lessons from fixed defects | \`context/lessons.md\` (post-repair / post-\`/review\`) |
| Temporary session handoff | \`memory.md\` via \`/remember\` |
`;
}

function renderSourceSpec(blueprint: ProjectBlueprint): string | null {
  const source = blueprint.sourceContext;
  if (!source) {
    return null;
  }

  const tweaksSection =
    source.appliedTweaks.length > 0
      ? `## 1. Subsequent User Refinements (Highest Priority — Override Earlier Spec Text)\n${source.appliedTweaks
          .map((t, i) => `${i + 1}. _(${t.appliedAt})_ ${t.instruction}`)
          .join("\n")}\n\n`
      : "";

  const decisionsHeadingNum = source.appliedTweaks.length > 0 ? 2 : 1;
  const decisionsSection =
    source.lockedDecisions.length > 0
      ? `## ${decisionsHeadingNum}. Locked Discovery Decisions (Override Conflicting Original Spec Text)\n${source.lockedDecisions
          .map((d, i) => {
            const note = d.customNote ? ` _(Note: ${d.customNote})_` : "";
            const overrideTag = d.isCustomOverride ? " **[Custom Override]**" : "";
            const rejected =
              d.rejectedOptions.length > 0
                ? `\n   - **Explicitly Rejected (Do Not Use):** ${d.rejectedOptions.join(" | ")}`
                : "";
            return `${i + 1}. **${d.topic}** — ${d.question}\n   - **Chosen:** ${d.chosenAnswer}${overrideTag}${note}${rejected}`;
          })
          .join("\n")}\n\n`
      : "";

  const rawHeadingNum =
    1 +
    (source.appliedTweaks.length > 0 ? 1 : 0) +
    (source.lockedDecisions.length > 0 ? 1 : 0);

  return `# ${blueprint.project.name} — Verbatim Source Specification & Locked Decisions

> **Selective Reference Archive — Do NOT Load on Every Routine Turn**
>
> This file preserves the user's exact original specification, confirmed discovery choices, and subsequent refinements verbatim so fine-grained details (exact copy, pricing, form fields, acceptance tables, and edge cases) are never lost to summarization.
> - **When to read:** Consult the relevant section(s) selectively when \`/architect\` drafts a new phase or feature blueprint in \`context/blueprints/\`, when \`/review\` audits milestone requirement completeness, or when resolving an ambiguity not spelled out in \`context/project-overview.md\`.
> - **Authority rule:** Where later user instructions, approved blueprints, \`context/*\` architecture rules, or the **Locked Discovery Decisions / Refinements** below conflict with the raw original specification text, the newer locked decision wins.

---

${tweaksSection}${decisionsSection}## ${rawHeadingNum}. Original Verbatim Specification

${source.rawSpecText}
`;
}

export function generateContextFiles(
  blueprint: ProjectBlueprint,
): GeneratedFile[] {
  const sourceSpecContent = renderSourceSpec(blueprint);

  return [
    {
      path: "context/project-overview.md",
      content: renderProjectOverview(blueprint),
      kind: "context",
      description:
        "Dynamically scaled product purpose, roles, business rules, workflows, edge cases, and acceptance checks.",
    },
    ...(sourceSpecContent
      ? [
          {
            path: "context/source-spec.md",
            content: sourceSpecContent,
            kind: "context" as const,
            description:
              "Verbatim original specification and locked discovery decisions (consulted selectively during /architect blueprinting and milestone /review).",
          },
        ]
      : []),
    {
      path: "context/architecture.md",
      content: renderArchitecture(blueprint),
      kind: "context",
      description:
        "Architectural style, folder layout, workspace/auth model, boundaries, invariants, and contention hotspots.",
    },
    {
      path: "context/build-plan.md",
      content: renderBuildPlan(blueprint),
      kind: "context",
      description:
        "Dynamically scaled milestone sequence, prerequisites, acceptance checks, and Phase 1 Graphify bootstrap.",
    },
    {
      path: "context/code-standards.md",
      content: renderCodeStandards(blueprint),
      kind: "context",
      description:
        "Stack-tailored coding rules, UI/domain ownership boundaries, Ponytail alignment, and exact commands.",
    },
    {
      path: "context/library-docs.md",
      content: renderLibraryDocs(blueprint),
      kind: "context",
      description:
        "Approved packages, provider adapter boundaries, dependency policy, and companion skills.",
    },
    {
      path: "context/progress-tracker.md",
      content: renderProgressTracker(blueprint),
      kind: "context",
      description:
        "Day-0 living progress ledger gated by /review and compulsory Graphify code verification.",
    },
    {
      path: "context/lessons.md",
      content: renderLessonsMd(blueprint),
      kind: "context",
      description:
        "Day-0 living lessons ledger (Rule / Evidence / Applies To) captured from real defects and retries.",
    },
    {
      path: "context/graph-system.md",
      content: renderGraphSystem(blueprint),
      kind: "context",
      description:
        "/graph-first spine, worker task contracts, failed-unit repair loop, and single-owner state rules.",
    },
    {
      path: "context/blueprints/.gitkeep",
      content: "",
      kind: "placeholder",
      description: "Destination folder for approved /architect feature blueprints.",
    },
    {
      path: ".graph/runs/.gitkeep",
      content: "",
      kind: "placeholder",
      description: "Destination folder for resumable /graph execution records.",
    },
  ];
}
