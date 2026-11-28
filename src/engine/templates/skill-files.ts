import {
  AGENT_TARGETS,
  BUILDER_PROFILES,
  resolveAgentLayout,
  type ProjectBlueprint,
} from "@/domain";
import type { GeneratedFile } from "../types";

interface SkillSpec {
  id: string;
  content: string;
  description: string;
}

function renderDomainRiskChecks(blueprint: ProjectBlueprint): string {
  return blueprint.workflowConfig.domainRiskChecks
    .map(
      (risk) =>
        `- **${risk.area}:** _Failure mode:_ ${risk.failureMode} → _Required check:_ ${risk.requiredCheck}`,
    )
    .join("\n");
}

function renderContentionPaths(blueprint: ProjectBlueprint): string {
  return blueprint.workflowConfig.sharedContentionPaths
    .map((p) => `- \`${p}\``)
    .join("\n");
}

function buildArchitectSkill(blueprint: ProjectBlueprint): SkillSpec {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const uiReadBlock = blueprint.stack.hasUi
    ? "- For interface work, read `context/ui-tokens.md`, `context/ui-rules.md`, and `context/ui-registry.md`.\n"
    : "";
  const uiBlueprintSection = blueprint.stack.hasUi
    ? "\n### UI Behavior\nRelevant screens, states (`loading`, `empty`, `error`, `populated`), responsive adaptations, and patterns from `context/ui-registry.md` to reuse.\n"
    : "";

  const content = `---
name: architect
description: Plan substantial ${blueprint.project.name} features and phases (invoked by /graph or directly). Produce an approval-ready blueprint with observable edge-case checks and non-circular task contracts.
---

# /architect — Implementation Blueprinting for ${blueprint.project.name}

Turn the current request, relevant project context, and verified code state into an implementation-ready blueprint.
**Hard Boundary:** Do NOT write application code, schedule workers, or modify \`.graph/runs/\` or \`context/progress-tracker.md\` while operating as \`/architect\`.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Establish Reality & Prior Lessons
1. Read \`AGENTS.md\`, then load **only** the context files relevant to this scope (\`context/project-overview.md\`, \`context/architecture.md\`, \`context/build-plan.md\`, \`context/code-standards.md\`, \`context/library-docs.md\`, and \`context/lessons.md\`).
${uiReadBlock}2. Inspect the active Git branch and existing code:
   - Once \`graphify-out/graph.json\` exists, run \`graphify query\` to verify what actually exists in code rather than trusting summaries blindly.
   - Separate **observed/implemented behavior**, **settled context rules**, **assumptions**, and **unknowns**.

## 2. Respect Settled Decisions & Triage Uncertainty
Do not reopen decisions already established in \`context/\` unless the user explicitly asks or code evidence exposes a real conflict. Reference the owning \`context/\` file rather than copying its rules into the blueprint.

- **Established decisions:** Follow \`context/\` directly.
- **Ordinary engineering details:** Choose a clean approach consistent with \`context/code-standards.md\` without pestering the user.
- **Material product, schema, permission, or architecture decisions:** Ask **one focused question at a time**, recommend the strongest option, and explain the trade-off briefly.

## 3. Address ${blueprint.project.name} Domain Risk Hotspots
Every blueprint touching relevant areas must account for these project-specific failure modes:
${renderDomainRiskChecks(blueprint)}

Also check whether multiple tasks touch shared contention paths (\`context/architecture.md\`) and sequence them explicitly rather than allowing conflicting parallel edits.

## 4. Define Compact Task Contracts & Dependencies
Break multi-step work into meaningful, independently verifiable tasks for \`/graph\`:
- **ID:** Stable identifier (\`T1\`, \`T2\`, …)
- **Outcome & Output:** Concrete files/endpoints/components produced
- **Depends On:** Only genuine blocking prerequisites (\`—\` when independent; zero circular dependencies)
- **Forbidden Scope:** Neighboring modules this task must *not* alter
- **Acceptance Checks:** Observable happy-path, edge-case (empty, long input, duplicate, failure), and permission checks

## 5. Blueprint Output Structure
Save the blueprint to \`context/blueprints/<feature-slug>.md\` and announce **\`Blueprint ready.\`** using the applicable sections below (scale depth dynamically to match the feature's complexity; omit irrelevant sections):

\`\`\`markdown
# [Feature / Phase] — Implementation Blueprint

### Goal & Observable Behavior
Expected user/system inputs, actions, outputs, and scope boundaries.

### Existing Context & Applicable Lessons
Verified current code state, \`context/\` references, and applicable rules from \`context/lessons.md\`.

### Data, State & Authorization
Entities, migrations, state transitions, and server-side workspace/role checks.

### Technical Approach & Shared Interfaces
Routes, domain services, provider adapters, and shared contracts settled upfront.
${uiBlueprintSection}
### Observable Edge & Failure Cases
Empty inputs, long/overflowing content, duplicate submissions, permission denials, and network/provider failures.

### Implementation Tasks
| ID | Task & Output | Depends On | Owned Scope / Forbidden Scope | Acceptance Checks |
|----|---------------|------------|-------------------------------|-------------------|
| T1 | ... | — | Owns: ... / Do not touch: ... | ... |
| T2 | ... | T1 | Owns: ... / Do not touch: ... | ... |

### Verification
Exact commands from \`context/code-standards.md\` and integration checks required.

### Open Decisions
Only unresolved items that genuinely block approval.
\`\`\`

## 6. Stop for Explicit Human Approval & Handoff
- **Stop and wait for explicit user approval** before implementation begins. Never treat silence as approval.
- When invoked by \`/graph\`, return the approved blueprint path (\`context/blueprints/<feature-slug>.md\`) so \`/graph\` immediately coordinates execution. If implementation later uncovers a fundamental plan flaw, return here to revise and re-approve rather than redesigning silently.
`;

  return {
    id: "architect",
    content,
    description:
      "Produces dynamically scaled, approval-gated blueprints with domain risk checks and compact task contracts.",
  };
}

function buildGraphSkill(blueprint: ProjectBlueprint): SkillSpec {
  const layout = resolveAgentLayout(blueprint.agentTargets);
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const subagentHints = layout.targets
    .map(
      (id) =>
        `- **${AGENT_TARGETS[id].name}:** ${AGENT_TARGETS[id].subagentReviewHint}`,
    )
    .join("\n");

  const imprintLine = blueprint.stack.hasUi
    ? "- Invoke `/imprint` only when a reviewed, user-approved reusable UI pattern emerged.\n"
    : "";

  const content = `---
name: graph
description: Primary entry coordinator for ${blueprint.project.name}. Routes work proportionally, invokes /architect when planning is needed, schedules bounded worker contracts, syncs Graphify AST, runs independent /review, repairs failed units, and captures lessons.
---

# /graph — Master Graph Engineering Coordinator for ${blueprint.project.name}

**\`/graph\` is the primary entry spine for development.** Coordinate work end-to-end from the user's request to verified completion so the developer never has to manually babysit handoffs between \`/architect\`, implementation, \`/review\`, and progress tracking.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Reconcile Reality First
Determine whether the user is starting new work, continuing an active run, fixing findings, or resuming an interrupted session:
- Check the active Git branch and working tree (preserve unrelated uncommitted changes).
- Read \`AGENTS.md\`, relevant \`context/*\` files, \`context/lessons.md\`, any active run in \`.graph/runs/\`, and \`memory.md\` when resuming.
- When \`graphify-out/graph.json\` exists, run \`graphify query\` to verify actual code state on this branch rather than assuming tracker entries or other-branch features exist here.

## 2. Route Proportionally (Direct vs. Graph Spine)
- **Direct Execution (Small / Clear / Isolated Change):** Skip heavyweight ceremony—implement following \`context/code-standards.md\`, run verification commands, run \`graphify update .\`, and report verified results.
- **Full Graph Spine (Feature, Phase, Multi-Module, or Risky Change):**
  1. If no approved blueprint exists in \`context/blueprints/\` for this scope, **invoke \`/architect\` first** and pause **only** at the human judgment gate (resolving open product questions & explicit blueprint approval).
  2. Once the blueprint is approved, construct and drive the task graph automatically through completion.

## 3. Persist Run State (\`.graph/runs/<task-slug>.md\`)
The \`/graph\` coordinator is the **sole writer** to \`.graph/runs/<task-slug>.md\` (workers return results and never overwrite shared state). Record:
- Objective, Git branch, and approved \`context/blueprints/<feature-slug>.md\` path
- Task table using these exact 6 states:
  - \`pending\` — waiting on upstream dependencies
  - \`ready\` — dependencies & shared contracts satisfied; eligible to dispatch
  - \`running\` — worker currently executing
  - \`blocked\` — waiting on external input or human decision
  - \`failed\` — execution or \`/review\` verification failed
  - \`verified\` — acceptance criteria + \`/review\` passed with observed evidence

## 4. Dispatch Compact Worker Contracts & Guard Contention Zones
Give every task/worker a bounded 4-part contract before coding:
- **Input:** Blueprint task spec + exact \`context/\` & \`context/lessons.md\` references
- **Output:** Target files/routes/components to deliver
- **Acceptance Checks:** Exact tests and edge cases required for "done"
- **Forbidden Scope:** Modules and files outside this task's boundary

**${blueprint.project.name} Contention Hotspots (Never Edit in Parallel Without Settling Contracts First):**
${renderContentionPaths(blueprint)}

For safe parallel tasks, enforce disjoint file ownership (or Git worktree isolation). After every wave that modifies source files:
- During **Phase 1**, initialize Graphify right after scaffolding the first source files so \`graphify-out/graph.json\` is created.
- On every subsequent wave, run \`graphify update .\` (zero-credit local AST — **0 API tokens / $0**).

## 5. Independent \`/review\` & Failed-Unit Repair Loop
A task is **not** complete because its worker says so. Run \`/review\` in an independent context:
${subagentHints}

- **\`PASS\`:** Mark verified tasks \`verified\` in \`.graph/runs/\` and schedule newly unblocked \`ready\` tasks.
- **\`PASS WITH ISSUES\` / \`BLOCKED\` (Return ONLY the Failed Unit):**
  Never regenerate working sibling modules. Send **only the failed task** back with a 6-part repair packet:
  1. \`Failed Unit\` (task ID & file)
  2. \`Reproducible Condition\` (exact input, viewport, or test command)
  3. \`Observed Failure\`
  4. \`Expected Behavior\`
  5. \`Permitted Repair Scope\` (strictly bounded)
  6. \`Recheck\` (local fix check + affected integration checks)
- **3-Attempt Cap & Root-Cause Diagnosis:** After 3 failed repair attempts on one task, **stop looping** and diagnose what is actually broken: *(a) implementation code, (b) local environment/tooling, (c) ambiguous/conflicting requirement, or (d) a faulty check*. Preserve \`.graph/runs/\` and surface the diagnosis to the user (or return to \`/architect\` if the plan itself must change).

## 6. Capture Lessons & Close Cleanly
Before reporting completion:
- Confirm all required tasks are \`verified\` with command + Graphify evidence, then update \`context/progress-tracker.md\`.
- **Save Lessons With Evidence:** If any task required a retry loop, exposed a subtle edge case, or required user correction for an avoidable mistake, append a compact \`Rule / Evidence / Applies To\` entry to \`context/lessons.md\` (or update the owning \`context/\` rule file when approved as permanent).
${imprintLine}- Offer \`/remember save\` when pausing work or switching coding agents.
`;

  return {
    id: "graph",
    content,
    description:
      "Primary /graph-first coordinator: invokes /architect, dispatches bounded task contracts, runs /review, repairs failed units, and records lessons.",
  };
}

function buildReviewSkill(blueprint: ProjectBlueprint): SkillSpec {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const cmds = blueprint.codeStandards.verificationCommands;
  const uiCheckBlock = blueprint.stack.hasUi
    ? `
## 4. UI, Viewport & State Completeness Check
Compare UI changes against \`context/ui-tokens.md\`, \`context/ui-rules.md\`, \`context/ui-registry.md\`, and the approved blueprint:
- Verify \`loading\`, \`empty\`, \`populated\` (including long titles/content at narrow mobile widths), \`validation\`, \`error\`, and \`permission-limited\` states.
- Check mobile + desktop responsiveness, keyboard focus/accessibility, neutral-first surface restraint, and reuse of existing registered patterns.
`
    : "";

  const content = `---
name: review
description: Read-only independent assessor for ${blueprint.project.name}. Verifies blueprint contracts, project-specific domain risks, exact stack commands, Graphify code truth, and Anti-Falsification rules, returning actionable failed-unit reports.
---

# /review — Independent Verification & Anti-Falsification Audit

Determine whether the built implementation genuinely satisfies the approved \`/architect\` blueprint, task acceptance checks, \`context/*\` invariants, and \`context/lessons.md\`.

> **Read-Only Assessor Boundary:** \`/review\` inspects, runs verification checks, and reports structured findings to \`/graph\` (or the user). Do **NOT** silently rewrite features, alter architecture, or update \`context/progress-tracker.md\`${blueprint.stack.hasUi ? " or `context/ui-registry.md`" : ""} directly during review.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Establish Review Scope & Mechanical Code Truth
1. Read \`AGENTS.md\`, the approved blueprint in \`context/blueprints/\`, any active \`.graph/runs/\` record, \`context/lessons.md\`, and only the \`context/*\` files relevant to the reviewed scope.
2. Inspect actual Git diff / source files and, once \`graphify-out/graph.json\` exists, run \`graphify query\` to confirm that claimed modules, routes, and boundaries exist on the active branch and are wired together.

## 2. Run Exact Stack Verification Commands
Execute and observe real output (passing isolated unit tests alone does not prove end-to-end integration works):
${cmds.typecheck ? `- Typecheck: \`${cmds.typecheck}\`\n` : ""}${cmds.lint ? `- Lint: \`${cmds.lint}\`\n` : ""}- Automated Tests: \`${cmds.test}\`
- Production Build: \`${cmds.build}\`

## 3. Audit ${blueprint.project.name} Domain Risks & Architecture Boundaries
Check every applicable project-specific risk invariant:
${renderDomainRiskChecks(blueprint)}

Also verify:
- Server-side authentication and workspace/tenant/role authorization (\`context/architecture.md\`); reject UI-only permission checks as **Critical**.
- Business logic kept out of presentation layers, external SDKs isolated behind adapters (\`context/library-docs.md\`), and external inputs validated (\`context/code-standards.md\`).
${uiCheckBlock}
## ${blueprint.stack.hasUi ? "5" : "4"}. Mandatory Anti-Falsification Audit
Explicitly inspect modified implementation and test files for:
- Hardcoded return values or branch shortcuts written solely to make a test pass
- Hollow or tautological assertions (e.g., \`expect(true).toBe(true)\`, asserting only mock calls while real behavior is untested)
- Stubbed, \`TODO\`, or no-op handlers masquerading as completed workflows
- Skipped/muted tests (\`skip\`, \`only\`, commented-out assertions) or suppressed type/lint errors hiding defects
- Claims of passing builds, migrations, or flows that were never actually executed

## ${blueprint.stack.hasUi ? "6" : "5"}. Evidence Labels & Actionable Output Report
Classify every check honestly as **\`Confirmed\`** (directly executed & verified in code/Graphify), **\`Likely\`** (inferred from inspection, not executed), or **\`Not Verified\`** (could not be checked).

Return **\`PASS\`**, **\`PASS WITH ISSUES\`**, or **\`BLOCKED\`** using severities **\`Critical\`**, **\`Major\`**, **\`Moderate\`**, or **\`Minor\`**, with reproducible repair scopes so \`/graph\` can return *only* the failed unit:

\`\`\`markdown
# Review — [Feature or Task Scope]

## Result
PASS | PASS WITH ISSUES | BLOCKED

## Scope
Reviewed files/branch, approved blueprint reference, and task IDs.

## Task Assessment (for \`/graph\`)
- \`T1\`: verified | failed | not verified — brief reason

## Findings (Actionable Repair Packets)
### [Critical | Major | Moderate | Minor] — [Short Title]
- **Failed Unit:** \`path/to/file\` (Task ID if applicable)
- **Reproducible Condition:** [Exact input, viewport, state, or command]
- **Expected:** [Approved blueprint / context requirement]
- **Found:** [Actual observed behavior]
- **Permitted Repair Scope:** [Smallest module/file scope to fix without touching working neighbors]
- **Required Recheck:** [Local check + integration check]

## Candidate Lesson (when a non-obvious defect was caught)
- **Rule / Evidence / Applies To:** [1-line candidate for \`context/lessons.md\`, if warranted]

## Verification Evidence
- Commands run & observed results (\`Confirmed\` / \`Likely\` / \`Not Verified\`)
- Graphify & Anti-Falsification audit status
\`\`\`
`;

  return {
    id: "review",
    content,
    description:
      "Read-only assessor auditing domain risk invariants, Anti-Falsification rules, and Graphify truth with actionable repair packets.",
  };
}

function buildRememberSkill(blueprint: ProjectBlueprint): SkillSpec {
  const content = `---
name: remember
description: Save or restore concise, secret-free session handoffs in memory.md across chats or coding environments (${blueprint.agentTargets.join(", ")}).
---

# /remember — Portable Session Continuity for ${blueprint.project.name}

Manage temporary session continuity in \`memory.md\`. Supports two explicit modes:
- \`/remember save\`
- \`/remember restore\`

If invoked as bare \`/remember\` without a mode and intent is ambiguous, ask whether to **save** or **restore**.

## Information Ownership & Security Rules
- **Temporary Handoff Only:** \`memory.md\` never replaces \`AGENTS.md\`, \`context/*\`, approved blueprints in \`context/blueprints/\`, \`.graph/runs/\`, \`context/lessons.md\`, or \`context/progress-tracker.md\`. Reference those file paths instead of copying their contents or task tables into \`memory.md\`.
- **Strict Secret Ban:** NEVER write API keys, tokens, passwords, cookies, connection strings, webhook secrets, or private user data into \`memory.md\`.

---

## Save Mode (\`/remember save\`)
1. Inspect the active Git branch, working-tree status, any active \`.graph/runs/<task-slug>.md\` record, and current code state (via \`graphify query\` if needed).
2. If \`memory.md\` already contains an active handoff from an unfinished session, briefly summarize what it holds before replacing it.
3. Write a concise handoff (keep under ~100 lines—never a chat transcript) to \`memory.md\`:

\`\`\`markdown
# Memory — [Active Feature or Session]

**Last updated:** [YYYY-MM-DD HH:mm]
**Git branch:** [branch name + clean/dirty working tree]
**Blueprint / Graph run:** [paths in \`context/blueprints/\` and \`.graph/runs/\`, if active]

## Work Completed This Session
- [Concise factual items]

## Session-Specific Decisions (Not Yet in \`context/\`)
- [Only temporary implementation context; durable rules belong in \`context/\`]

## Current State & Unfinished Work
- [What works, uncommitted edits, or active blockers]

## Next Session Starts With
1. [Single concrete next step — e.g., \`/graph resume <run-slug>\`]

## Open Questions
- [Only unresolved blockers]
\`\`\`

4. Do **not** mark \`.graph/runs/\` tasks verified or update \`context/progress-tracker.md\` inside \`/remember save\`. Confirm: *\`Memory saved to memory.md.\`*

---

## Restore Mode (\`/remember restore\`)
1. Read \`memory.md\` and \`AGENTS.md\` (do not mechanically read every context file on restore).
2. Reconcile \`memory.md\` against reality: check the active Git branch, any referenced \`.graph/runs/\` file, and \`graphify query\` (when \`graphify-out/graph.json\` exists). **If newer code or durable \`context/\` conflicts with stale \`memory.md\`, actual code and \`context/\` win.**
3. Report concisely:
   - Work being resumed & active references
   - Verified state vs. uncommitted/uncertain items
   - Recommended next action & any open questions
4. **Wait for user confirmation** before starting implementation on a standalone restore (or return context to \`/graph\` if called inside an authorized graph resume).
`;

  return {
    id: "remember",
    content,
    description:
      "Two-mode (/remember save & /remember restore) secret-free session handoff skill.",
  };
}

function buildPerformanceReviewSkill(blueprint: ProjectBlueprint): SkillSpec {
  const cmds = blueprint.codeStandards.verificationCommands;

  const content = `---
name: performance-review
description: Evidence-driven performance optimization workflow (measure -> diagnose -> propose -> approve -> implement -> remeasure -> keep or revert) for ${blueprint.project.name}.
---

# /performance-review — Evidence-Driven Optimization

Use when **${blueprint.project.name}** has a measured latency, query, memory, render, or bundle bottleneck. Never optimize based on guesswork.

\`\`\`text
measure → identify bottleneck → propose smallest fix → approve → implement → remeasure → keep or revert
\`\`\`

---

## 1. Measure Baseline First
Read \`AGENTS.md\`, \`context/architecture.md\`, and \`context/code-standards.md\`. Capture concrete baseline metrics before editing code (e.g., route/API wall-clock latency, DB query count & \`EXPLAIN\` plan, bundle size, render count, or Core Web Vitals). Never fabricate numbers.

## 2. Diagnose Actual Bottleneck
Use profiling output and \`graphify query\` to pinpoint the real cause (e.g., request waterfalls, N+1 queries, unbounded fetches, missing/unselective indexes, oversized client bundles, unnecessary re-renders).

## 3. Protect Correctness, Auth & Tenant Isolation
- **Correctness outranks speed.** Never weaken server-side authorization or validation to shave milliseconds.
- **Caching Safety:** Be strictly careful caching anything tied to user identity, workspace/tenant scope, permissions, billing, or balances. Never use a cache key that could leak one user's or organization's data to another, or serve stale authorization state.
- **Database Indexes:** Evaluate query shape, selectivity, and write overhead before adding indexes; schema changes require explicit approval.

## 4. Propose Before Substantial Changes
Present a concise report (**Baseline**, **Measured Bottleneck**, **Proposed Minimal Fix**, **Expected Gain**, **Correctness/Cache Risk**, **Verification Plan**) and obtain approval before structural or schema changes.

## 5. Remeasure & Keep-or-Revert Gate
Re-run the exact baseline measurement plus \`${cmds.test}\` and \`${cmds.build}\`:
- **Keep** only if measurable improvement is confirmed AND all tests/invariants remain green.
- **Revert immediately** if metrics do not improve, regress, or add complexity that does not pay for itself.
`;

  return {
    id: "performance-review",
    content,
    description:
      "7-step measure -> diagnose -> propose -> remeasure -> keep/revert workflow with tenant-safe caching rules.",
  };
}

function buildImprintSkill(blueprint: ProjectBlueprint): SkillSpec {
  const content = `---
name: imprint
description: Record implemented, reviewed, and user-approved reusable UI patterns in context/ui-registry.md, or audit existing UI consistency.
---

# /imprint — UI Pattern Registry & Consistency Steward

Preserve visual and interaction consistency across **${blueprint.project.name}** by maintaining \`context/ui-registry.md\`. Do **not** use \`/imprint\` to design future UI before code exists.

---

## Normal Mode (Recording a Proven Pattern)
1. **Read UI Context & Code:** Read \`context/ui-tokens.md\`, \`context/ui-rules.md\`, and \`context/ui-registry.md\`, then inspect the actual implemented component(s).
2. **Eligibility Gate — Only imprint when ALL are true:**
   - Implemented in real project code
   - Passed \`/review\`
   - Approved by the user
   - Genuinely reusable across more than one screen/flow
   *(If the UI is feature-specific or one-off, stop and report: **\`No imprint needed — implementation is feature-specific.\`** Never pad \`context/ui-registry.md\` for activity.)*
3. **Deduplicate First:** Check \`context/ui-registry.md\` to see whether this updates an existing pattern, adds a valid variant, or introduces a genuinely new pattern. Never encode competing patterns for the same job—if implementation conflicts with \`context/ui-tokens.md\` or \`context/ui-rules.md\`, surface the conflict for a decision instead of enshrining drift.
4. **Record Concisely:** Add or update the entry in \`context/ui-registry.md\` using its exact Entry Format (filepath, surface/border, typography/spacing, states, responsive behavior, and usage guidance). Keep \`context/ui-registry.md\` compact and grounded in code evidence.

---

## Audit Mode (When Asked to Audit Existing UI)
1. Inspect implemented screens across the codebase (using \`graphify query\` where helpful).
2. Identify repeated UI elements that have drifted into competing implementations.
3. Report discrepancies clearly and recommend a single baseline—wait for confirmation before rewriting \`context/ui-registry.md\` or normalizing components.
`;

  return {
    id: "imprint",
    content,
    description:
      "Records reviewed, approved reusable UI patterns in context/ui-registry.md and supports UI consistency audits.",
  };
}

function buildUiRefineSkill(blueprint: ProjectBlueprint): SkillSpec {
  const content = `---
name: ui-refine
description: Separate post-functional 5-pass UI refinement workflow for ${blueprint.project.name} (Information Architecture -> Screen Composition -> Responsive -> Visual -> States).
---

# /ui-refine — Post-Functional UI Refinement for ${blueprint.project.name}

Use **only after** a feature or phase has been functionally implemented and reviewed:
\`/graph (functional work complete) → [when requested] /ui-refine → refinement plan → approval → implementation → /review → /imprint\`

---

## 1. Scope & Product Boundary Protection
Read \`AGENTS.md\`, the completed feature's blueprint in \`context/blueprints/\`, \`context/ui-tokens.md\`, \`context/ui-rules.md\`, \`context/ui-registry.md\`, and \`context/lessons.md\`. Inspect related screens together when navigation or hierarchy connects them.

- **Allowed:** Improve grouping, hierarchy, reading order, progressive disclosure, action placement, responsive mobile adaptation (drawers/sheets/condensed rows), spacing, typography, states, and visual polish.
- **Forbidden Without \`/architect\`:** Never silently add new product features, change permissions/authorization, alter domain state machines, or require new database fields. Surface any product/architecture question separately.

## 2. Run the 5 Refinement Passes in Order (Structure Before Decoration)
1. **Pass 1 — Information Architecture:** What belongs together? What is primary vs. secondary vs. progressively disclosed?
2. **Pass 2 — Screen Composition:** Establish unmistakable reading order (*Where am I? What matters? What can I do?*). Remove nested card clutter and detached actions.
3. **Pass 3 — Intentional Responsive Composition:** Restructure mobile views intentionally (>= 44px touch targets, sheets/menus where appropriate) rather than merely shrinking desktop columns.
4. **Pass 4 — Visual Token Alignment:** Apply \`context/ui-tokens.md\` (neutral-first surfaces + restrained brand accent) and reuse patterns from \`context/ui-registry.md\`.
5. **Pass 5 — Complete State Quality:** Verify \`empty\`, \`loading\`, \`populated\`, \`editing\`, \`validation\`, \`error\`, \`disabled\`, and \`permission-limited\` states, plus long-text wrapping/truncation at narrow widths.

## 3. Refinement Plan & Approval Gate
Before making substantial UI edits, present a concise **\`# UI Refinement — [Scope]\`** plan (What Exists, Main UX Problems, Desktop & Mobile Direction, Per-Screen Keep/Change, Existing Patterns Reused) and **wait for explicit user approval**.

After implementation, run \`graphify update .\` and \`/review\`, then run \`/imprint\` if a new reusable pattern was approved.
`;

  return {
    id: "ui-refine",
    content,
    description:
      "User-triggered 5-pass post-functional UI refinement workflow with scope protection and approval gate.",
  };
}

export function generateSkillFiles(
  blueprint: ProjectBlueprint,
): GeneratedFile[] {
  const layout = resolveAgentLayout(blueprint.agentTargets);

  const skills: SkillSpec[] = [
    buildArchitectSkill(blueprint),
    buildGraphSkill(blueprint),
    buildReviewSkill(blueprint),
    buildRememberSkill(blueprint),
    buildPerformanceReviewSkill(blueprint),
  ];

  if (blueprint.stack.hasUi) {
    skills.push(buildImprintSkill(blueprint), buildUiRefineSkill(blueprint));
  }

  const files: GeneratedFile[] = [];

  for (const skill of skills) {
    files.push({
      path: `.agents/skills/${skill.id}/SKILL.md`,
      content: skill.content,
      kind: "skill",
      description: skill.description,
    });
  }

  if (layout.mirrorClaudeSkills) {
    for (const skill of skills) {
      files.push({
        path: `.claude/skills/${skill.id}/SKILL.md`,
        content: skill.content,
        kind: "claude-mirror",
        description: `Exact Claude Code / T3 Code mirror of .agents/skills/${skill.id}/SKILL.md.`,
      });
    }
  }

  return files;
}
