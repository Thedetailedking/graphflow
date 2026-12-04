import {
  AGENT_TARGETS,
  BUILDER_PROFILES,
  resolveAgentLayout,
  resolveStackSurface,
  slugifyProjectName,
  type PlatformSurface,
  type ProjectBlueprint,
} from "@/domain";
import type { GeneratedFile } from "../types";

interface SkillSpec {
  id: string;
  content: string;
  description: string;
  extraFiles?: {
    relativePath: string;
    content: string;
    description: string;
  }[];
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
  const sourceSpecReadLine = blueprint.sourceContext
    ? "- **Selective Spec Cross-Check:** When drafting a phase or feature blueprint, read the relevant section(s) of `context/source-spec.md` to capture exact form fields, pricing, copy, status enums, manual-vs-automated boundaries, and acceptance criteria omitted from summaries (honoring any newer locked decisions in `context/*` first).\n"
    : "";
  const uiBlueprintSection = blueprint.stack.hasUi
    ? "\n### UI Craft & States\nScreens, custom non-native controls, persistent-shell skeleton shapes (`loading`, `empty`, `error`, `populated`), responsive mobile/desktop ergonomics, and `context/ui-registry.md` patterns to reuse.\n"
    : "";

  const content = `---
name: architect
description: Blueprint substantial ${blueprint.project.name} features or phases before code is written. Use when invoked by /graph, when starting a build-plan phase, or when requirements touch multiple modules, schemas, or permissions.
---

# /architect — Implementation Blueprinting for ${blueprint.project.name}

Turn the request, owning \`context/\` files, and verified code state into an approval-ready blueprint with **CLI-verifiable seams** and bounded task contracts.
**Scope Boundary:** Author only \`context/blueprints/<feature-slug>.md\`. Leave application source files, \`.graph/runs/\`, and \`context/progress-tracker.md\` untouched while operating as \`/architect\`.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Establish Reality & Prior Lessons
1. Read \`AGENTS.md\`, then load **only** the \`context/\` files relevant to this scope (\`context/project-overview.md\`, \`context/architecture.md\`, \`context/build-plan.md\`, \`context/code-standards.md\`, \`context/library-docs.md\`, and \`context/lessons.md\`).
${sourceSpecReadLine}${uiReadBlock}2. Inspect the active Git branch and existing code:
   - When \`graphify-out/graph.json\` exists, run \`graphify query\` to confirm what actually exists on this branch.
   - Separate **implemented behavior**, **settled context rules**, **assumptions**, and **open decisions**.
3. **Ecosystem & Package Freshness Check (Before Scaffolding or Installing):**
   - Whenever this phase/feature scaffolds project structure, installs new packages, or integrates an external SDK, verify the exact current official package names, install commands, and **${blueprint.stack.framework}** directory/config conventions against live registries or official docs *before* finalizing the blueprint.
   - If any suggested package name, config filename, or folder convention in \`context/library-docs.md\`, \`context/architecture.md\`, or \`context/build-plan.md\` is outdated, use the current official standard in the blueprint and include an explicit task to update the owning \`context/\` file.${
     blueprint.stack.hasUi
       ? `\n4. **One-Time Visual Identity Check (Before First UI Phase Only):**\n   - When drafting the first blueprint that builds visible UI pages/screens (skip during pure backend/scaffold setup), check the \`Visual Identity Status\` line at the top of \`context/ui-tokens.md\`.\n   - If it still says \`Starter Defaults (Unconfirmed)\` or \`Inspiration Provided\`, pause with **one short question** offering: **(A)** Run \`/design-system\` with 1–3 inspiration links, screenshots, or preferred brand colors first, or **(B)** Keep the starter defaults and proceed immediately.\n   - Once confirmed (either after \`/design-system\` or user approval of defaults), include updating \`Visual Identity Status\` in \`context/ui-tokens.md\` to \`Confirmed\` so later phases never ask again.`
       : ""
   }

## 2. Mandate CLI-Verifiable Seams & Domain Risk Guards
Design every feature so 95% of its behavior can be proven via fast local CLI checks (\`<2s\`, near-zero token cost):
- Place validation, authorization, state transitions, and calculations in domain/service modules callable directly from CLI tests—decoupled from UI click handlers.
- Account for every applicable **${blueprint.project.name}** domain risk hotspot:
${renderDomainRiskChecks(blueprint)}
- Sequence tasks that touch shared contention paths (\`context/architecture.md\`) so parallel workers never collide.

## 3. Triage Decisions Proportionally & Evolve Context Beyond v1
- Follow settled decisions in \`context/\` directly (cite the owning file rather than copying its rules).
- **Going Beyond Initial Phases:** \`context/build-plan.md\` only covers initial v1 milestones. When the user requests a new v2+ feature, promotes a former v1 non-goal, or introduces a new package, external skill, or MCP server, include an explicit task in the blueprint to update \`context/project-overview.md\`, \`context/architecture.md\`, or \`context/library-docs.md\` so durable context evolves cleanly alongside the code.
- Decide ordinary implementation details cleanly using \`context/code-standards.md\`.
- Ask **one focused question at a time** (recommending the strongest option) only for genuine product, schema, or security trade-offs.

## 4. Blueprint Output Structure
Write \`context/blueprints/<feature-slug>.md\` (scaling depth dynamically to match complexity):

\`\`\`markdown
# [Feature / Phase] — Implementation Blueprint

### Goal & Observable Behavior
User/system inputs, actions, outputs, and scope boundaries.

### Existing Context & Applicable Lessons
Verified code state, owning \`context/\` pointers, and applicable guards from \`context/lessons.md\`.

### Data, State & Server Authorization
Entities, idempotent migrations, state transitions, and server-side tenant/role checks.

### CLI-Verifiable Seams & Shared Interfaces
Pure domain/service functions, route/command contracts, and provider adapters testable without GUI clicks.
${uiBlueprintSection}
### Observable Edge & Failure Cases
Empty inputs, long/overflowing strings, duplicate submissions, permission denials, and provider failures.

### Implementation Tasks
| ID | Task & Output | Depends On | Owned Scope / Forbidden Scope | CLI Acceptance Checks |
|----|---------------|------------|-------------------------------|-----------------------|
| T1 | ... | — | Owns: ... / Leave untouched: ... | ... |
| T2 | ... | T1 | Owns: ... / Leave untouched: ... | ... |

### Verification Plan
Exact CLI commands from \`context/code-standards.md\` plus any \`.agents/skills/verify/features/\` updates needed.

### Open Decisions
Only unresolved items that genuinely block approval.
\`\`\`

## 5. Completion Criterion & Human Gate
Done when \`context/blueprints/<feature-slug>.md\` is written with zero circular dependencies, every task names a checkable CLI acceptance test, and you announce **\`Blueprint ready.\`** and **pause for explicit user approval** before any implementation starts.
- **Never treat silence as approval.**
- If implementation later uncovers a fundamental plan flaw, return to \`/architect\` to revise and re-approve the blueprint rather than redesigning silently.
`;

  return {
    id: "architect",
    content,
    description:
      "Produces approval-gated blueprints with CLI-verifiable seams, domain risk checks, and bounded task contracts.",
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
    ? "- Invoke `/imprint` when a reviewed, user-approved reusable UI pattern emerged.\n"
    : "";

  const content = `---
name: graph
description: Primary development coordinator for ${blueprint.project.name}. Use as the front door for new features, build-plan phases, multi-file changes, or resuming an active run in .graph/runs/.
---

# /graph — Master Graph Engineering Coordinator for ${blueprint.project.name}

Coordinate work end-to-end from request to verified completion while keeping routine waves **credit-efficient** (fast CLI verification inside waves; standalone \`/verify\` reserved for milestone user-POV runs).

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Reconcile Reality First
- Check the active Git branch and working tree (preserve unrelated uncommitted edits).
- Read \`AGENTS.md\`, relevant \`context/*\` files, \`context/lessons.md\`, active \`.graph/runs/\` records, and \`memory.md\` when resuming.
- When \`graphify-out/graph.json\` exists, run \`graphify query\` to confirm actual code state on this branch.

## 2. Route Proportionally
- **Direct Execution (Small / Isolated Change):** Implement at the clean domain/UI seam following \`context/code-standards.md\`, run stack CLI checks, run \`graphify update .\`, apply the Compounding Trust Ratchet if fixing a defect, and report verified results.
- **Full Graph Spine (Feature, Phase, or Multi-Module Scope):**
  1. Require an approved blueprint in \`context/blueprints/\`—invoke \`/architect\` first if none exists and pause **only** for open product questions and explicit blueprint approval.
  2. Drive the approved task graph automatically to verified completion.

## 3. Persist Run State (\`.graph/runs/<task-slug>.md\`)
\`/graph\` is the **sole writer** to \`.graph/runs/<task-slug>.md\`. Track every task with these exact 6 states:
- \`pending\` — waiting on upstream dependencies
- \`ready\` — dependencies & shared contracts satisfied; eligible to dispatch
- \`running\` — worker currently executing
- \`blocked\` — waiting on external input or human decision
- \`failed\` — execution or \`/review\` verification failed
- \`verified\` — acceptance criteria + CLI \`/review\` passed with observed evidence

## 4. Dispatch Bounded Worker Contracts & Guard Contention Zones
Give every worker a 4-part contract: **Input** (\`context/\` + blueprint slice), **Output** (owned files), **Acceptance Checks** (CLI tests + edge cases), and **Forbidden Scope** (neighbor modules left untouched).

**${blueprint.project.name} Contention Hotspots (Sequence Explicitly — Never Edit Concurrently):**
${renderContentionPaths(blueprint)}

After every code-modifying wave:
- Initialize Graphify during Phase 1 once source files exist so \`graphify-out/graph.json\` is created.
- Run \`graphify update .\` on every subsequent wave (**0 API tokens / $0**).

## 5. Independent CLI-Fast \`/review\` & Targeted Repair Loop
Run \`/review\` in an independent context (routine waves run fast CLI checks without opening interactive browsers):
${subagentHints}

- **\`PASS\`:** Mark tasks \`verified\` in \`.graph/runs/\` and dispatch newly \`ready\` tasks.
- **\`PASS WITH ISSUES\` / \`BLOCKED\`:** Return **only the failed unit** with a 6-part repair packet:
  1. \`Failed Unit\` (task ID & file)
  2. \`Reproducible Condition\` (exact input, viewport, or CLI command)
  3. \`Observed Failure\`
  4. \`Expected Behavior\`
  5. \`Permitted Repair Scope\` (strictly bounded)
  6. \`Recheck\` (local fix check + affected integration checks)
- **3-Attempt Cap → \`/diagnose\`:** After 3 failed repair attempts on one task, stop retrying and run \`/diagnose\` to isolate whether code, environment, requirement, or check is broken. Preserve \`.graph/runs/\` and report clearly.

## 6. Compounding Trust Ratchet & Completion Criterion
Done when every task in \`.graph/runs/<task-slug>.md\` is \`verified\`, \`graphify update .\` is current, \`context/progress-tracker.md\` is updated, and:
- **Ratchet Applied:** Any defect or retry encountered during the run is locked into a structural guard (type/schema, lint/structural test, or behavioral seam test) + \`context/lessons.md\` entry.
${imprintLine}- Recommend \`/verify\` when a user-facing milestone is ready for end-to-end real-app testing, or \`/remember save\` when pausing.
`;

  return {
    id: "graph",
    content,
    description:
      "Primary /graph coordinator: routes work, schedules bounded task contracts, runs CLI-fast /review, repairs failed units, and enforces the Compounding Trust Ratchet.",
  };
}

function surfaceHarnessGuide(
  surface: PlatformSurface,
  blueprint: ProjectBlueprint,
): {
  surfaceLabel: string;
  cliHarness: string;
  interactiveHarness: string;
  doctorCheck: string;
  evidenceTargets: string;
} {
  const cmds = blueprint.codeStandards.verificationCommands;
  switch (surface) {
    case "web":
      return {
        surfaceLabel: "Web Application",
        cliHarness: `Boot the real \`${blueprint.stack.framework}\` app on an isolated port and run headless Playwright CLI journeys (\`npx playwright test --reporter=line\` asserting visible ARIA controls, real clicks/form submits, zero \`console.error\`/\`pageerror\`, and state surviving a full page reload) plus real HTTP + \`${blueprint.stack.database}\` row checks—printing compact terminal pass/fail lines with **zero vision-screenshot token burn**.`,
        interactiveHarness: `Start \`${cmds.dev}\`, open a single isolated browser tab, drive controls via accessible ARIA roles/labels (never brittle pixel coordinates), and verify both dark and high-contrast light themes at mobile (375px) and desktop (1280px) widths.`,
        doctorCheck: `Confirm dev port is reachable, environment variables are present, and \`${blueprint.stack.database}\` migrations/seed state are ready before driving.`,
        evidenceTargets:
          "Headless Playwright/HTTP CLI output, zero uncaught console/page errors, HTTP status + JSON payload assertions, persisted database rows after reload, and (in interactive mode) saved screenshots.",
      };
    case "mobile":
      return {
        surfaceLabel: "iOS & Android Mobile Application",
        cliHarness: `Drive real screen & navigation flows via headless Maestro CLI (\`maestro test .maestro/\`) or full-screen React Native journey harnesses against real SecureStore + \`${blueprint.stack.database}\` test records (asserting zero JS runtime/redbox errors and persisted state across app relaunch)—finishing in terminal text with near-zero token burn.`,
        interactiveHarness: `Boot a single simulator/emulator via \`${cmds.dev}\` (or \`agent-device\` / Expo), drive screens via \`testID\` / accessibility labels, and verify safe-area insets, bottom navigation, and offline/poor-network states.`,
        doctorCheck: `Confirm Metro/bundler health, clean simulator/emulator boot state, and reachable \`${blueprint.stack.database}\` backend config.`,
        evidenceTargets:
          "Maestro/RN journey CLI summary, zero JS redbox/runtime errors, SecureStore/session transitions, persisted backend records after relaunch, and (in interactive mode) device screenshots.",
      };
    case "desktop":
      return {
        surfaceLabel: "Desktop Application (Windows / macOS / Linux)",
        cliHarness: `Run real core command & IPC integration journeys (\`${cmds.test}\` + headless desktop/IPC harness) against an isolated scratch app-data directory (\`${blueprint.stack.database}\`), closing and re-opening the store to prove persisted state survives process restart without launching interactive GUI loops.`,
        interactiveHarness: `Launch \`${cmds.dev}\` against a temporary app-data directory, drive window views via WebDriver/CDP or keyboard shortcuts, and confirm window resize, focus rings, and clean shutdown.`,
        doctorCheck: `Confirm native toolchain/IPC build passes (\`${cmds.build}\`) and verify an isolated scratch data directory is active so user data is untouched.`,
        evidenceTargets:
          "IPC/command journey output, verified SQLite/local file persistence inside the scratch data dir after restart, clean exit code 0, and (in interactive mode) window capture.",
      };
    case "cli":
      return {
        surfaceLabel: "Command-Line Interface (CLI)",
        cliHarness: `Build (\`${cmds.build}\`) and spawn the **real compiled CLI binary/entrypoint** inside an isolated temporary directory (\`mkdtemp\`), passing non-interactive flags (\`--yes\`, \`--json\`), asserting exact exit codes (0 vs. invalid-input non-zero), \`stdout\`/\`stderr\`, created files, and idempotent re-run behavior.`,
        interactiveHarness: `Drive interactive terminal prompts inside an isolated PTY session to verify prompt ergonomics, help output, and Ctrl+C cancellation cleanup.`,
        doctorCheck: `Confirm \`${cmds.build}\` succeeds, binary/entrypoint resolves, and working directory is a disposable temp folder.`,
        evidenceTargets:
          "Captured real binary invocation, exit codes (0 on success, non-zero on invalid input), redacted stdout/stderr diff, and generated filesystem tree across repeated runs.",
      };
    case "api":
      return {
        surfaceLabel: "Backend API / Service",
        cliHarness: `Boot the real service against an isolated test schema and run scripted HTTP/ASGI/httptest multi-step user journeys (auth → create → mutate → 400/401/403 rejection checks → re-query persisted \`${blueprint.stack.database}\` state + idempotency replay), confirming zero unhandled 500s in server logs.`,
        interactiveHarness: `Boot \`${cmds.dev}\` against a disposable test database, run end-to-end \`curl\`/script sequences across multi-step workflows, and inspect OpenAPI/health endpoints.`,
        doctorCheck: `Confirm health endpoint returns ready, migrations are applied cleanly on a test schema, and required env vars are set.`,
        evidenceTargets:
          "HTTP status codes, redacted response JSON, database row/state assertions before & after mutations, and clean server logs with zero unhandled exceptions.",
      };
  }
}

function buildVerifySkill(blueprint: ProjectBlueprint): SkillSpec {
  const surface = resolveStackSurface(blueprint.stack);
  const guide = surfaceHarnessGuide(surface, blueprint);
  const cmds = blueprint.codeStandards.verificationCommands;

  const featureFiles = blueprint.project.coreWorkflows.map((wf, index) => {
    const slug = slugifyProjectName(wf.name) || `feature-${index + 1}`;
    const fileName = `${String(index + 1).padStart(2, "0")}-${slug}.md`;
    const content = `# Feature ${index + 1}: ${wf.name}

**Surface:** ${guide.surfaceLabel}
**Trigger:** ${wf.trigger}
**Expected Outcome:** ${wf.outcome}

## Sub-features & Journey Steps
${wf.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

## Seed & Preconditions (Isolated State)
- Start from a clean, isolated test account/seed state (never mutate human dev data) and trigger: *${wf.trigger}*.

## How \`/verify\` Tests This Journey (Real Booted Runtime)
- **No Unit-Test Shortcut:** \`/review\` already ran \`${cmds.test}\` unit tests. Drive **${wf.name}** through the **real booted runtime / headless E2E harness** defined in \`.agents/skills/verify/SKILL.md\` (creating the reusable journey script first if one does not exist yet).
- Assert observable end-to-end outcomes, reload/re-query persistence, and zero runtime/console/server errors:
${wf.acceptanceChecks.map((c) => `  - [ ] ${c}`).join("\n")}

## Edge Cases & Gotchas (Never Weaken Checks to Force Green)
${wf.edgeCases.map((e) => `- ${e}`).join("\n")}
`;
    return {
      slug,
      fileName,
      title: wf.name,
      relativePath: `features/${fileName}`,
      content,
      description: `Pre-seeded end-to-end verification journey for ${wf.name}.`,
    };
  });

  const featuresReadme = `# ${blueprint.project.name} — Real-App Feature Verification Map

Automatically kept in sync whenever you run \`/verify\`. Each file defines a real user-facing journey, how to prove it against the **real booted runtime**, and edge-case gotchas.

## How \`/verify\` Runs
- **Default (Fast Terminal Runtime Proof):** Drives the **real booted app / headless E2E runner** via terminal commands (Playwright CLI, Maestro CLI, real HTTP/IPC/binary scripts) for full runtime proof at near-zero AI credit cost.
- **Visual Walkthrough (On Request):** If you say *"open it in the browser/window so I can watch"*, \`/verify\` launches the live ${guide.surfaceLabel.toLowerCase()} for visual inspection.

## Mapped Features
${featureFiles.map((f) => `- [\`${f.fileName}\`](./${f.fileName}) — **${f.title}**`).join("\n")}
`;

  const content = `---
name: verify
description: Standalone end-to-end real-app verification for ${blueprint.project.name} (${guide.surfaceLabel}). Automatically keeps feature maps in sync and proves the booted application works end-to-end via fast terminal harnesses (or live visual window when requested).
---

# /verify — Real-App End-to-End Verification for ${blueprint.project.name}

Prove that **${blueprint.project.name}** genuinely works end-to-end on the **real running application**—beyond *"it compiles"* and beyond isolated unit tests—with a single \`/verify\` command.

> **Hard Rigor Rule — Unit Tests Alone Never Count as \`/verify\`:** \`/review\` already runs \`${cmds.test}\`. \`/verify\` must exercise the **real booted runtime and public user entrypoints** (real routes, real auth/session boundaries, real persisted \`${blueprint.stack.database}\` / filesystem state, and zero uncaught runtime/\`console.error\`/server errors). By default, run headless E2E/CLI harnesses in the terminal so credit usage stays minimal; launch a live browser/simulator/desktop window **only** when the user explicitly asks to watch or inspect visually.

---

## 1. Auto-Sync Feature Map First (\`.agents/skills/verify/features/README.md\`)
Before running checks, reconcile \`.agents/skills/verify/features/README.md\` and its feature files against current routes/screens/commands (via \`graphify query\`):
- Add or update feature journey files inside \`.agents/skills/verify/features/\` (and mirror to \`.claude/skills/verify/features/\` when present) whenever new user-facing flows exist.
- **Never weaken expectations** to match broken code—if current code violates an intended feature flow, keep the expectation intact and flag a **Product Regression**.

## 2. Doctor (Read-Only Pre-Flight Check)
Verify the target is healthy before driving:
- ${guide.doctorCheck}
- Refuse to double-drive or wipe a shared user session; use isolated test ports, temp directories, or test accounts.

## 3. Drive Real User Journeys
Execute the requested (or all) journeys in \`.agents/skills/verify/features/README.md\`:
- **Default Fast Terminal Harness:** ${guide.cliHarness}
- **When User Requests Live Visual Walkthrough:** ${guide.interactiveHarness}
- If a feature does not yet have an executable headless CLI/E2E journey script, author that reusable script as part of verification so every future \`/verify\` run executes it in seconds.
- Exercise the **real user path and public boundaries**—never internal test-only setters or mocked-out core logic.

## 4. Persistence Proof & Clean Teardown
- Collect redacted proof evidence (redact any tokens/keys as \`<REDACTED>\`): ${guide.evidenceTargets}
- **Reload / Re-Query Proof:** Always verify that mutated state actually persisted (reload the page, re-query the database/API, or re-open the CLI/desktop store) and check logs for hidden errors.
- Tear down only the processes, scratch directories, or test records started by this run, confirming captured evidence remains intact.

## Completion Criterion
Done when the feature map is synced, every target journey has executed end-to-end against the booted runtime, cleanup is complete, and you report an explicit **\`PASS\`**, **\`PASS + NOTES\`**, or **\`FAIL\`** verdict citing exact command outputs and persistence checks.
`;

  return {
    id: "verify",
    content,
    description:
      "Single-command real-app verification (/verify) with automatic feature-map sync and booted-runtime terminal harnesses.",
    extraFiles: [
      {
        relativePath: "features/README.md",
        content: featuresReadme,
        description:
          "Auto-synced index of real-app feature verification journeys.",
      },
      ...featureFiles.map((f) => ({
        relativePath: f.relativePath,
        content: f.content,
        description: f.description,
      })),
    ],
  };
}

function buildDiagnoseSkill(blueprint: ProjectBlueprint): SkillSpec {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const cmds = blueprint.codeStandards.verificationCommands;

  const content = `---
name: diagnose
description: Disciplined root-cause loop for hard bugs, flaky failures, 3-strike /graph stalls, and performance bottlenecks in ${blueprint.project.name}. Use when something throws, fails, behaves unexpectedly, or runs slowly.
---

# /diagnose — Red-Loop Bug Diagnosis & Evidence-Driven Performance

Solve hard bugs and performance regressions through **observable CLI feedback loops**—never by staring at code and guessing. Redact any secret in outputs as \`<REDACTED>\`.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## Branch A — Bug & Regression Diagnosis (6 Mandatory Phases)

### Phase 1: Build a Tight, Red-Capable CLI Loop
Construct **one fast, deterministic, unattended command** (failing test in \`${cmds.test}\`, \`curl\`/HTTP script, CLI invocation, or minimal harness) that drives the real bug path and goes **red on this exact symptom**:
- **Completion Criterion (No Red Command = No Phase 2):** Name the single command, run it once, and show its redacted failing output. Stop and ask the user for environment/trace access if a loop genuinely cannot be constructed—do not theorize without a loop.

### Phase 2: Reproduce & Minimize
Shrink inputs, config, and steps one cut at a time (re-running the loop after each cut) until **every remaining element is load-bearing** (removing any piece makes the loop go green).

### Phase 3: Rank 3–5 Falsifiable Hypotheses
List **3–5 ranked hypotheses** before editing code. State a concrete prediction for each:
> *"If <X> is the root cause, changing <Y> will make the red loop turn green."*

### Phase 4: Targeted \`[DEBUG-xxxx]\` Instrumentation
Test one variable at a time. Prefix any temporary log with a unique tag such as \`[DEBUG-7f2a]\` so Phase 6 cleanup is a single grep.

### Phase 5: Real-Seam Regression Test, Fix & Compounding Ratchet
1. Turn the minimal repro into an automated test at the **real behavioral seam** (watch it fail first).
2. Fix the root cause (never slap a rationalization comment on a symptom) and watch the test + \`${cmds.test}\` pass.
3. **Apply the Compounding Trust Ratchet (\`AGENTS.md\`):** Lock the class of bug into a type/schema constraint, lint/structural check, or seam test + \`context/lessons.md\` entry so it cannot recur.

### Phase 6: Cleanup Gate
- [ ] Original un-minimized repro passes cleanly
- [ ] Zero \`[DEBUG-...]\` tags or throwaway scripts remain (\`grep\` verified)
- [ ] \`graphify update .\` executed

---

## Branch B — Performance Bottlenecks (\`measure → diagnose → propose → implement → remeasure → keep or revert\`)

Use when **${blueprint.project.name}** has a latency, query, memory, render, or bundle-size regression:

1. **Measure Baseline First:** Capture real wall-clock latency, query count / \`EXPLAIN\` plan, memory, or bundle size before touching code. Never invent numbers.
2. **Prove the Bottleneck:** Use profiling output and \`graphify query\` to isolate the exact hotspot (N+1 queries, waterfalls, missing indexes, oversized client imports, unnecessary re-renders).
3. **Protect Auth & Tenant Safety:** Correctness outranks speed. Never cache user/tenant-scoped data with a key that could leak across accounts or serve stale authorization state; obtain approval before adding DB indexes or schema changes.
4. **Propose Minimal Fix → Implement → Remeasure:** Re-run the exact baseline benchmark plus \`${cmds.test}\` and \`${cmds.build}\`:
   - **Keep** only when numbers prove a meaningful gain and all checks stay green.
   - **Revert immediately** if metrics do not improve, regress, or add complexity that does not pay for itself.
`;

  return {
    id: "diagnose",
    content,
    description:
      "6-phase red-repro bug diagnosis loop merged with measure -> fix -> remeasure performance optimization.",
  };
}

function buildReviewSkill(blueprint: ProjectBlueprint): SkillSpec {
  const profile = BUILDER_PROFILES[blueprint.builderProfile];
  const cmds = blueprint.codeStandards.verificationCommands;
  const uiCheckBlock = blueprint.stack.hasUi
    ? `
## 4. UI Craft, Zero-Native-Controls & Anti-Slop Audit
Audit modified UI files against \`context/ui-tokens.md\`, \`context/ui-rules.md\`, and \`context/ui-registry.md\`:
- **Zero Native Browser Controls:** Flag raw \`<select>\`/\`<option>\`, native checkboxes/radios, browser \`type="search"\` cancel icons, or \`window.alert()\`/\`confirm()\` as defects—require custom themed components.
- **Anti-Slop & Interaction Physics:** Flag hue-gradient surfaces, gradient text, glowing cards, raw emojis as UI icons, \`transition-all\`, \`scale(0)\` entrances, or \`ease-in\` dropdowns as defects.
- **Persistent-Shell Skeletons & Contrast:** Confirm route loading states keep mounted top/bottom navigation solid while rendering layout-accurate shimmer skeletons, and verify contrast in both dark and light modes.
- **States & Ergonomics:** Verify \`loading\`, \`empty\`, \`populated\` (long text on narrow mobile widths), \`validation/error\`, and \`>= 44px\` touch targets.
`
    : "";

  const antiFalsificationNum = blueprint.stack.hasUi ? "5" : "4";
  const outputNum = blueprint.stack.hasUi ? "6" : "5";
  const reviewSourceSpecNote = blueprint.sourceContext
    ? " (Consult `context/source-spec.md` selectively only when auditing milestone requirement completeness or resolving a requirement ambiguity.)"
    : "";

  const content = `---
name: review
description: Read-only independent assessor for ${blueprint.project.name}. Audits CLI verification commands, domain risks, comment hygiene, UI craft, and Anti-Falsification rules, returning bounded failed-unit repair packets.
---

# /review — Independent Verification & Anti-Falsification Audit

Verify whether the implementation genuinely satisfies the approved \`/architect\` blueprint, \`context/*\` invariants, and \`context/lessons.md\`.

> **Read-Only Assessor Boundary:** Inspect code, run CLI verification checks, and report structured findings. Leave application source files, \`context/progress-tracker.md\`${blueprint.stack.hasUi ? ", and `context/ui-registry.md`" : ""} untouched during \`/review\`.

## Communication Style (${profile.label})
${profile.agentCommunicationSummary}

---

## 1. Establish Scope & Graphify Code Truth
1. Read \`AGENTS.md\`, the approved blueprint in \`context/blueprints/\`, active \`.graph/runs/\` state, \`context/lessons.md\`, and only the \`context/*\` files relevant to the diff.${reviewSourceSpecNote}
2. Inspect the actual Git diff and run \`graphify query\` (when \`graphify-out/graph.json\` exists) to verify claimed modules, seams, and wiring exist on this branch.

## 2. Run Exact Stack CLI Verification Commands
Execute and observe real CLI output (passing isolated unit tests alone does not prove end-to-end integration works; keep routine review credit-fast without launching interactive browsers):
${cmds.typecheck ? `- Typecheck: \`${cmds.typecheck}\`\n` : ""}${cmds.lint ? `- Lint: \`${cmds.lint}\`\n` : ""}- Automated Tests: \`${cmds.test}\`
- Production Build: \`${cmds.build}\`

## 3. Audit ${blueprint.project.name} Domain Risks, Seams & Comment Hygiene
Check every applicable project-specific risk invariant:
${renderDomainRiskChecks(blueprint)}

Also verify:
- **Server-Side Auth & Tenant Scope (\`context/architecture.md\`):** Reject UI-only permission hiding or unscoped queries as **Critical**.
- **CLI-Verifiable Seams & Adapter Boundaries:** Business logic lives in testable domain/service modules; external SDKs sit behind adapters (\`context/library-docs.md\`).
- **Comment Hygiene (\`context/code-standards.md\`):** Flag noisy AI narration/rationalization comments (\`// fetch user\`, workaround excuses, \`TODO\` stubs) for removal, and verify load-bearing **\`WHY\` / invariant comments** are present on subtle security, concurrency, or external-API constraints.
${uiCheckBlock}
## ${antiFalsificationNum}. Mandatory Anti-Falsification & Behavioral Test Audit
Inspect modified code and tests for:
- Hardcoded return values or branch shortcuts written solely to pass a test
- Hollow or mock-only assertions (e.g., \`expect(true).toBe(true)\`, or mocking the unit under test instead of asserting real behavioral outcomes)
- Stubbed, \`TODO\`, or no-op handlers masquerading as completed workflows
- Skipped/muted tests (\`skip\`, \`only\`) or suppressed type/lint errors hiding defects
- Claims of passing builds, migrations, or flows that were never actually executed

## ${outputNum}. Evidence Labels & Actionable Output Report
Label every check **\`Confirmed\`** (executed & observed), **\`Likely\`** (inspected, not executed), or **\`Not Verified\`**. Return **\`PASS\`**, **\`PASS WITH ISSUES\`**, or **\`BLOCKED\`**:

\`\`\`markdown
# Review — [Feature or Task Scope]

## Result
PASS | PASS WITH ISSUES | BLOCKED

## Task Assessment (for \`/graph\`)
- \`T1\`: verified | failed | not verified — brief reason

## Findings (Actionable Repair Packets)
### [Critical | Major | Moderate | Minor] — [Short Title]
- **Failed Unit:** \`path/to/file\` (Task ID)
- **Reproducible Condition:** [Exact input, viewport, state, or CLI command]
- **Expected:** [Blueprint / context invariant]
- **Found:** [Observed behavior]
- **Permitted Repair Scope:** [Smallest file/module boundary]
- **Required Recheck:** [Local check + integration check]

## Compounding Ratchet Candidate ("Who Catches This Tomorrow?")
- **Structural Guard + Lesson:** [Type, lint rule, structural test, or \`context/lessons.md\` entry to lock in]

## Verification Evidence
- Commands run & observed results (\`Confirmed\` / \`Likely\` / \`Not Verified\`)
- Graphify & Anti-Falsification audit status
\`\`\`
`;

  return {
    id: "review",
    content,
    description:
      "Read-only assessor auditing CLI checks, domain risks, comment/UI craft, Anti-Falsification, and Compounding Ratchet candidates.",
  };
}

function buildRememberSkill(blueprint: ProjectBlueprint): SkillSpec {
  const owningTargets = blueprint.stack.hasUi
    ? "`context/code-standards.md`, `context/architecture.md`, or `context/ui-rules.md`"
    : "`context/code-standards.md` or `context/architecture.md`";

  const content = `---
name: remember
description: Manage session handoffs in memory.md ('/remember save', '/remember restore') or permanently lock a user preference/correction into project structure and context ('/remember rule').
---

# /remember — Session Continuity & Permanent Rule Lock for ${blueprint.project.name}

Supports three explicit modes:
- \`/remember save\` — write a concise, secret-free session handoff to \`memory.md\`
- \`/remember restore\` — reconcile \`memory.md\` against live Git + Graphify truth
- \`/remember rule <instruction>\` — lock a repeated preference or correction permanently into structure + \`context/\`

If invoked as bare \`/remember\` without arguments, ask whether to **save**, **restore**, or **lock a permanent rule**.
**Strict Secret Ban:** Never write API keys, tokens, passwords, cookies, or private credentials into \`memory.md\` or \`context/\`.

---

## 1. Save Mode (\`/remember save\`)
1. Inspect active Git branch, working tree, active \`.graph/runs/\` file, and \`graphify query\` state.
2. Summarize any existing unfinished handoff in \`memory.md\` before replacing it.
3. Write a compact handoff (under ~90 lines; cite \`context/\` and \`.graph/runs/\` paths rather than duplicating them):

\`\`\`markdown
# Memory — [Active Feature or Session]

**Last updated:** [YYYY-MM-DD HH:mm]
**Git branch:** [branch + clean/dirty status]
**Active Blueprint / Graph Run:** [paths in \`context/blueprints/\` and \`.graph/runs/\`, if any]

## Completed This Session
- [Verified items]

## Unfinished Work & Current State
- [In-progress files, uncommitted edits, or blockers]

## Next Session Starts With
1. [Single concrete command — e.g., \`/graph resume <slug>\`]
\`\`\`

4. Do **not** mark \`.graph/runs/\` tasks \`verified\` or update \`context/progress-tracker.md\` inside \`/remember save\`. Confirm: *\`Memory saved to memory.md.\`*

---

## 2. Restore Mode (\`/remember restore\`)
1. Read \`memory.md\` and \`AGENTS.md\`.
2. Reconcile against live Git status, referenced \`.graph/runs/\` state, and \`graphify query\`. **Live code and durable \`context/\` always outrank stale \`memory.md\` notes.**
3. Report verified state, uncommitted work, and the single recommended next step, then **wait for user confirmation** before editing code.

---

## 3. Permanent Rule Lock (\`/remember rule\`)
Use whenever the user states a standing preference, corrects a UI/code taste detail, repeats an instruction, or says *"lock this in"*:
1. **Generalize to the Right Class + Record Exact \`Why\`:** Write the rule at the **component or module class level** (broad enough to protect the next component, narrow enough not to break unrelated elements—e.g., *"Raised surfaces use subtle shadow, not heavy borders"*), recording the user's exact **Why** (never inventing one silently).
2. **Encode in Structure First:** Add or update the type/schema constraint, lint rule, shared UI/service helper, or structural test that enforces the rule mechanically.
3. **Pin in Owning Context:** Update ${owningTargets} and append a compact \`Rule / Evidence / Structural Guard / Applies To\` entry in \`context/lessons.md\`.
4. Confirm in one line: *\`Locked in permanently: [structural guard + context file path].\`*
`;

  return {
    id: "remember",
    content,
    description:
      "Three-mode continuity & rule-ratchet skill (/remember save, /remember restore, /remember rule).",
  };
}

function buildDesignSystemSkill(blueprint: ProjectBlueprint): SkillSpec {
  const surface = resolveStackSurface(blueprint.stack);
  const inspirationNote =
    blueprint.ui?.inspirationSources && blueprint.ui.inspirationSources.length > 0
      ? `\nConfigured inspiration references in \`context/ui-tokens.md\`: ${blueprint.ui.inspirationSources.join(", ")}\n`
      : "";

  const content = `---
name: design-system
description: Establish product-derived UI direction and extract deep 8-layer UI/UX craft from reference URLs, screenshots, mockups, or brand specs for ${blueprint.project.name} (${surface}). Automatically fills in missing motion, custom-control, skeleton, counterpart-theme, and mobile-native craft into context/ui-tokens.md and context/ui-rules.md.
---

# /design-system — Product Direction, Reference & Screenshot Craft Extractor

Use when the user shares 1–2 website/app URLs, pastes a **screenshot, mockup, or color palette image**, or asks to establish/upgrade the visual and interaction language of **${blueprint.project.name}**.${inspirationNote}
> **Why This Skill Exists:** Non-designers share links or screenshots expecting the *complete feel*—quiet chrome, deliberate spacing, crisp contrast, native-feeling motion, and real product character—not two copied hex colors pasted over stiff browser defaults.
>
> **Screenshot & Partial-Image Gap-Filling Rule:** A static screenshot or color swatch shows colors, layout, and mood—but **never** shows animations, dropdown physics, loading skeletons, press states, the opposite light/dark theme, or mobile touch behavior. Whenever given an image or partial spec, extract all **visible visual DNA** (palette, surface hierarchy, typography mood, 4px density, corner radii) **and automatically synthesize all missing invisible layers** (Layers 2, 3, 4, 5, and 7 below) so they match the image's exact character seamlessly.

---

## 0. Write the 5-Line Product Direction First (Before Tokens)
Derive five concrete lines from **${blueprint.project.name}** itself (ban empty filler words like *"clean, modern, sleek, minimal, premium"*):
1. **Product:** What it does and for whom in one plain sentence.
2. **Character:** 2–3 concrete adjectives (e.g., *calm, exact, warm* or *fast, editorial, tactile*).
3. **World / Material:** The real-world material palette it belongs to (sets neutral surface tint + accent).
4. **Rich Moments (1–2 max):** Where visual craft lives (e.g., a live data chart, rendered product object, or focused preview) while surrounding chrome stays quiet.
5. **Signature Detail (1 max):** One recognizable detail unique to this product (e.g., crisp keycaps, live status hairline, custom tabular receipt).

---

## 1. Inspect Reference Sources Deeply (All 8 UI/UX Craft Layers)
Analyze the provided URLs, screenshots, or brand tokens across **all 8 UI/UX Craft Layers**:

1. **Dual-Theme Surface & Contrast Architecture:**
   - Stepped neutral canvas vs. elevated card vs. floating popover surfaces, quiet hairline borders (6–10% opacity), WCAG AA+ secondary copy in **both** dark mode and high-contrast light mode, and zero hue gradients/glows/blobs on chrome.
2. **Custom Controls (Zero Browser/OS Default Widgets):**
   - Custom select/dropdown popovers (or mobile bottom sheets), custom checkboxes/switches, custom search inputs with clear buttons, custom dialogs, and slim themed scrollbars—eliminating every raw \`<select>\`, \`<option>\`, and default OS widget.
3. **Loading Choreography & Perceived Speed:**
   - Persistent navigation shell (keep mounted top/bottom bars solid during route transitions), layout-matched shimmer skeletons mirroring exact card/list/editor geometry, and \`<16ms\` press feedback.
4. **Interaction & Motion Physics:**
   - Never animate 100x/day keyboard actions; keep UI transitions **\`<300ms\`** using strong custom **\`ease-out\`** (\`cubic-bezier(0.23, 1, 0.32, 1)\`), **never \`ease-in\`**, **never \`scale(0)\`** (start from \`scale(0.95) + opacity: 0\`), origin-aware popovers (\`transform-origin\` at trigger; modals centered), \`:active { transform: scale(0.97) }\`, named transition properties (never \`transition-all\`), and \`prefers-reduced-motion\` compliance.
5. **Platform-True Ergonomics & Native Mobile Floor (${surface.toUpperCase()}):**
   - Mobile/Web: \`@media (hover: hover) and (pointer: fine)\` (no stuck touch hover), \`-webkit-tap-highlight-color: transparent\`, \`100dvh\` app shells / \`100svh\` heroes, \`overscroll-behavior: none\` on root + \`contain\` on sheets, \`viewport-fit=cover\` + \`env(safe-area-inset-*)\`, \`touch-action: manipulation\`, \`user-select: none\` on controls only, fixed bottom nav/sheets, \`>= 44px\` targets, \`>= 16px\` mobile inputs. Desktop: keyboard-first navigation (\`Escape\`, arrows, focus rings) and balanced split-pane proportions.
6. **4px Rhythm, Nested Radii & Typography:**
   - Strict 4px spacing grid, nested radius math (\`innerRadius = outerRadius - padding\`, min \`4px\`), sentence-case labels (no wide-tracked ALL-CAPS everywhere), \`tabular-nums\`, one consistent line-icon set (zero raw emojis as icons), and no exclamation marks or \`"Welcome back! 👋"\` fluff.
7. **Complete Interactive States:**
   - Explicit visual treatment for \`loading\`, \`empty\`, \`populated\` (long-string truncation), \`validation/error\`, and \`disabled\`.
8. **Originality & Template Check:**
   - Translate craft, spacing ratios, contrast logic, and motion physics into **${blueprint.project.name}**—never copy proprietary logos, brand names, illustrations, or copy. Run the **Template Check:** *"If you swapped the product name for another product, would this screen still fit?"* If yes, sharpen the direction and signature detail.

## 2. Present Brief Synthesis & Codify Into Project Context
1. Present the 5-Line Product Direction + extracted tokens, control primitives, skeleton strategy, and motion rules for user confirmation (or apply directly when invoked with explicit user instructions).
2. Update \`context/ui-tokens.md\` (setting \`Visual Identity Status\` to \`Confirmed\`) and \`context/ui-rules.md\` so every future \`/architect\`, \`/graph\`, and \`/review\` run enforces all 8 layers automatically.
3. Build or align the foundational shared primitives (e.g., \`Button\`, \`Card\`, \`CustomSelect\`, \`Skeleton\`, \`ThemeToggle\`) and register proven patterns in \`context/ui-registry.md\` via \`/imprint\` once reviewed and approved.

## Completion Criterion
Done when \`context/ui-tokens.md\` and \`context/ui-rules.md\` encode the 5-Line Product Direction and all 8 craft layers with zero placeholder values, zero native browser dropdown/checkbox leftovers remain in shared UI primitives, and \`graphify update .\` + stack CLI checks pass.
`;

  return {
    id: "design-system",
    content,
    description:
      "Writes 5-Line Product Direction and extracts all 8 UI/UX craft layers (anti-slop, contrast, custom controls, motion physics, native mobile floor) into ui-tokens.md & ui-rules.md.",
  };
}

function buildImprintSkill(blueprint: ProjectBlueprint): SkillSpec {
  const content = `---
name: imprint
description: Record implemented, /review-verified, user-approved reusable UI patterns in context/ui-registry.md, or run Audit Mode to consolidate drifted UI components.
---

# /imprint — UI Pattern Registry & Consistency Steward

Maintain \`context/ui-registry.md\` from **proven production code** in **${blueprint.project.name}**. Keep unbuilt or one-off UI out of the registry.

---

## Normal Mode (Recording a Proven Pattern)
1. Read \`context/ui-tokens.md\`, \`context/ui-rules.md\`, and \`context/ui-registry.md\`, then inspect the implemented component file.
2. **Binary Eligibility Gate — Require ALL Four:**
   - Implemented in real project source code
   - Passed \`/review\` (including zero native browser-default controls)
   - Approved by the user
   - Reused across two or more screens/flows
   *(For one-off feature UI, stop and report: **\`No imprint needed — implementation is feature-specific.\`**)*
3. **Deduplicate & Record:** Update an existing entry or add one concise entry using \`context/ui-registry.md\`'s exact table format (filepath, surface/border, typography/spacing, interactive states, responsive adaptation). Surface any token conflict rather than enshrining drift.

---

## Audit Mode (Consolidating Existing UI)
1. Query implemented components across the codebase (via \`graphify query\`).
2. Flag duplicate/drifted UI variants or leftover native browser controls (\`<select>\`, raw checkboxes, unstyled scrollbars).
3. Recommend a single canonical component per pattern and wait for user confirmation before normalizing files.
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
description: Post-functional 5-pass UI refinement & anti-slop polish workflow for ${blueprint.project.name} (Information Architecture -> Screen Composition -> Mobile-Native Ergonomics -> Dual-Theme Tokens, Quiet Chrome & Custom Controls -> States & Motion Physics).
---

# /ui-refine — Post-Functional UI Refinement & Anti-Slop Polish for ${blueprint.project.name}

Run **after** a feature is functionally complete and verified:
\`/graph (functional work complete) → /ui-refine → refinement plan → user approval → implementation → /review → /imprint\`

---

## 1. Scope & Product Boundary Protection
Read \`AGENTS.md\`, the feature's blueprint in \`context/blueprints/\`, \`context/ui-tokens.md\`, \`context/ui-rules.md\`, \`context/ui-registry.md\`, and \`context/lessons.md\`.
- **In Scope:** Hierarchy, decluttering, removing AI-slop tells (gradients/glows/emojis/random spacing), custom non-native controls, persistent-shell skeletons, dual-theme contrast, interaction physics, and mobile-native CSS polish.
- **Requires \`/architect\`:** New product features, permission/auth rule changes, domain state-machine changes, or database schema edits.

## 2. Execute the 5 Refinement Passes in Order (Structure Before Polish)
1. **Pass 1 — Information Architecture & Copy:** Group related controls, keep one primary CTA per screen, cut greeting fluff (\`"Welcome back! 👋"\`), exclamation marks, and \`"New ✨"\` hype badges, and move secondary options behind progressive disclosure.
2. **Pass 2 — Screen Composition & 4px Rhythm:** Establish instant reading order (*Where am I? What matters? What next?*), enforce a 4px spacing scale + nested radius math (\`innerRadius = outerRadius - padding\`), and cut redundant breadcrumbs or nested card borders.
3. **Pass 3 — Mobile-Native & Desktop Ergonomics:** Apply the Native Mobile CSS Floor (\`@media (hover: hover) and (pointer: fine)\`, \`-webkit-tap-highlight-color: transparent\`, \`100dvh\`/\`100svh\`, \`overscroll-behavior\`, \`env(safe-area-inset-*)\`, \`touch-action: manipulation\`, fixed bottom nav/sheets, \`>= 44px\` targets, \`>= 16px\` inputs).
4. **Pass 4 — Quiet Chrome, Dual-Theme Tokens & Custom Controls:** Strip hue gradients on surfaces, gradient text, glowing borders, and emoji-as-icons; enforce high-contrast light + dark tokens from \`context/ui-tokens.md\`, sentence-case labels, \`tabular-nums\`, and custom non-native controls.
5. **Pass 5 — Complete States, Motion Physics & Template Check:** Verify persistent-shell shimmer skeletons (\`loading\`), \`empty\`, \`populated\`, \`validation/error\`; enforce \`<300ms\` custom \`ease-out\` (never \`ease-in\`), \`scale(0.95)\` entrances (never \`scale(0)\`), origin-aware popovers, \`:active scale(0.97)\`, no \`transition-all\`, \`prefers-reduced-motion\`, and the **Template Check** (*would this screen still fit an unrelated product?*).

## 3. Approval Gate (\`Before / After / Why\` Table) & Completion Criterion
Present a concise **\`# UI Refinement — [Scope]\`** plan including a **\`| Before | After | Why |\`** markdown table of concrete changes and **pause for explicit user approval** before editing code. Done when approved edits pass \`/review\` and \`graphify update .\`.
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
    buildVerifySkill(blueprint),
    buildDiagnoseSkill(blueprint),
    buildReviewSkill(blueprint),
    buildRememberSkill(blueprint),
  ];

  if (blueprint.stack.hasUi) {
    skills.push(
      buildDesignSystemSkill(blueprint),
      buildImprintSkill(blueprint),
      buildUiRefineSkill(blueprint),
    );
  }

  const files: GeneratedFile[] = [];

  for (const skill of skills) {
    files.push({
      path: `.agents/skills/${skill.id}/SKILL.md`,
      content: skill.content,
      kind: "skill",
      description: skill.description,
    });

    if (skill.extraFiles) {
      for (const extra of skill.extraFiles) {
        files.push({
          path: `.agents/skills/${skill.id}/${extra.relativePath}`,
          content: extra.content,
          kind: "skill",
          description: extra.description,
        });
      }
    }
  }

  if (layout.mirrorClaudeSkills) {
    const agentFiles = [...files];
    for (const agentFile of agentFiles) {
      const mirrorPath = agentFile.path.replace(
        /^\.agents\/skills\//,
        ".claude/skills/",
      );
      files.push({
        path: mirrorPath,
        content: agentFile.content,
        kind: "claude-mirror",
        description: `Exact Claude Code / T3 Code mirror of ${agentFile.path}.`,
      });
    }
  }

  return files;
}
