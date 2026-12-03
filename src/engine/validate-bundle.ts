import { projectBlueprintSchema, resolveAgentLayout } from "@/domain";
import type {
  GeneratedBundle,
  GeneratedFile,
  ValidationIssue,
  ValidationReport,
} from "./types";

const CORE_REQUIRED_PATHS = [
  "START-HERE.md",
  "AGENTS.md",
  "memory.md",
  ".gitignore",
  "context/project-overview.md",
  "context/architecture.md",
  "context/build-plan.md",
  "context/code-standards.md",
  "context/library-docs.md",
  "context/progress-tracker.md",
  "context/lessons.md",
  "context/graph-system.md",
  "context/blueprints/.gitkeep",
  ".graph/runs/.gitkeep",
  ".agents/skills/architect/SKILL.md",
  ".agents/skills/graph/SKILL.md",
  ".agents/skills/verify/SKILL.md",
  ".agents/skills/verify/features/README.md",
  ".agents/skills/diagnose/SKILL.md",
  ".agents/skills/review/SKILL.md",
  ".agents/skills/remember/SKILL.md",
] as const;

const UI_CONDITIONAL_PATHS = [
  "context/ui-tokens.md",
  "context/ui-rules.md",
  "context/ui-registry.md",
  ".agents/skills/design-system/SKILL.md",
  ".agents/skills/imprint/SKILL.md",
  ".agents/skills/ui-refine/SKILL.md",
] as const;

const KNOWN_WORKFLOW_SKILLS = [
  "architect",
  "graph",
  "verify",
  "diagnose",
  "review",
  "remember",
  "design-system",
  "imprint",
  "ui-refine",
] as const;

const BACKTICK_PATH_REGEX =
  /`((?:START-HERE\.md|AGENTS\.md|CLAUDE\.md|memory\.md|context\/[a-zA-Z0-9._/-]+|\.agents\/skills\/[a-zA-Z0-9._/-]+|\.claude\/skills\/[a-zA-Z0-9._/-]+))`/g;

const WORKFLOW_SKILL_CALL_REGEX = new RegExp(
  "`/(" + KNOWN_WORKFLOW_SKILLS.join("|") + ")(?:\\s+(?:save|restore|rule))?`",
  "g",
);

function stackTextCorpus(bundle: GeneratedBundle): string {
  const { stack } = bundle.blueprint;
  return [
    stack.presetId,
    stack.language,
    stack.framework,
    stack.styling ?? "",
    stack.database,
    stack.auth,
    stack.deployment,
    ...stack.additionalServices,
    ...stack.packages.map((p) => `${p.name} ${p.purpose}`),
  ]
    .join(" ")
    .toLowerCase();
}

/**
 * Stage C — Deterministic Static Validator.
 * Verifies file completeness, Living Ledger Day-0 cleanliness, skill role boundaries,
 * cross-reference integrity, CLAUDE.md / .claude/skills mirroring, UI consistency,
 * Compounding Trust Ratchet, CLI-first /verify, /diagnose, and stack contradiction absence.
 */
export function validateGeneratedBundle(
  bundle: GeneratedBundle,
): ValidationReport {
  const issues: ValidationIssue[] = [];
  const passedChecks: string[] = [];

  const schemaCheck = projectBlueprintSchema.safeParse(bundle.blueprint);
  if (!schemaCheck.success) {
    for (const issue of schemaCheck.error.issues) {
      issues.push({
        code: "INVALID_BLUEPRINT",
        severity: "error",
        message: `Blueprint schema error at ${issue.path.join(".") || "root"}: ${issue.message}`,
      });
    }
  } else {
    passedChecks.push("Canonical ProjectBlueprint schema & invariants valid");
  }

  const fileMap = new Map<string, GeneratedFile>();
  for (const file of bundle.files) {
    if (fileMap.has(file.path)) {
      issues.push({
        code: "DUPLICATE_FILE_PATH",
        severity: "error",
        filePath: file.path,
        message: `Duplicate generated file path: ${file.path}`,
      });
    } else {
      fileMap.set(file.path, file);
    }

    if (file.kind !== "placeholder" && file.content.trim().length === 0) {
      issues.push({
        code: "EMPTY_FILE",
        severity: "error",
        filePath: file.path,
        message: `Generated file is empty: ${file.path}`,
      });
    }
  }

  // 1. Core required files
  let missingCore = false;
  for (const requiredPath of CORE_REQUIRED_PATHS) {
    if (!fileMap.has(requiredPath)) {
      missingCore = true;
      issues.push({
        code: "MISSING_REQUIRED_FILE",
        severity: "error",
        filePath: requiredPath,
        message: `Required workflow file is missing: ${requiredPath}`,
      });
    }
  }
  if (!missingCore) {
    passedChecks.push("All core root, context, and workflow skill files present");
  }

  // 2. Conditional UI files
  let uiConsistent = true;
  if (bundle.blueprint.stack.hasUi) {
    for (const uiPath of UI_CONDITIONAL_PATHS) {
      if (!fileMap.has(uiPath)) {
        uiConsistent = false;
        issues.push({
          code: "MISSING_UI_FILE",
          severity: "error",
          filePath: uiPath,
          message: `stack.hasUi is true, but required UI file is missing: ${uiPath}`,
        });
      }
    }
  } else {
    for (const uiPath of UI_CONDITIONAL_PATHS) {
      if (fileMap.has(uiPath)) {
        uiConsistent = false;
        issues.push({
          code: "UNEXPECTED_UI_FILE",
          severity: "error",
          filePath: uiPath,
          message: `stack.hasUi is false, but UI file was generated: ${uiPath}`,
        });
      }
    }
  }
  if (uiConsistent) {
    passedChecks.push(
      bundle.blueprint.stack.hasUi
        ? "UI tokens, UI rules, UI registry, /design-system, /imprint & /ui-refine wired consistently"
        : "Headless/non-UI mode cleanly omits all UI files and UI skills",
    );
  }

  // 3. CLAUDE.md and .claude/skills mirror consistency (including nested features/ files)
  const layout = resolveAgentLayout(bundle.blueprint.agentTargets);
  const allAgentSkillTreeFiles = bundle.files.filter((f) =>
    f.path.startsWith(".agents/skills/"),
  );
  const agentSkillEntryFiles = allAgentSkillTreeFiles.filter((f) =>
    f.path.endsWith("/SKILL.md"),
  );
  const claudeSkillFiles = bundle.files.filter((f) =>
    f.path.startsWith(".claude/skills/"),
  );

  let mirrorValid = true;
  if (layout.includeClaudeMd) {
    const claudeMd = fileMap.get("CLAUDE.md");
    if (!claudeMd) {
      mirrorValid = false;
      issues.push({
        code: "MISSING_CLAUDE_MD",
        severity: "error",
        filePath: "CLAUDE.md",
        message:
          "CLAUDE.md is required when T3 Code or Claude Code is selected.",
      });
    } else if (claudeMd.content.trim() !== "@AGENTS.md") {
      mirrorValid = false;
      issues.push({
        code: "INVALID_CLAUDE_MD",
        severity: "error",
        filePath: "CLAUDE.md",
        message:
          "CLAUDE.md must be strictly '@AGENTS.md' so rules are never duplicated.",
      });
    }

    const expectedClaudePaths = new Set<string>();
    for (const skillFile of allAgentSkillTreeFiles) {
      const mirrorPath = skillFile.path.replace(
        /^\.agents\/skills\//,
        ".claude/skills/",
      );
      expectedClaudePaths.add(mirrorPath);
      const mirror = fileMap.get(mirrorPath);
      if (!mirror) {
        mirrorValid = false;
        issues.push({
          code: "MISSING_CLAUDE_SKILL_MIRROR",
          severity: "error",
          filePath: mirrorPath,
          message: `Missing .claude/skills mirror for ${skillFile.path}`,
        });
      } else if (mirror.content !== skillFile.content) {
        mirrorValid = false;
        issues.push({
          code: "CLAUDE_SKILL_MIRROR_DRIFT",
          severity: "error",
          filePath: mirrorPath,
          message: `${mirrorPath} content drifted from ${skillFile.path}`,
        });
      }
    }

    for (const claudeSkill of claudeSkillFiles) {
      if (!expectedClaudePaths.has(claudeSkill.path)) {
        mirrorValid = false;
        issues.push({
          code: "ORPHAN_CLAUDE_SKILL",
          severity: "error",
          filePath: claudeSkill.path,
          message: `Orphan file in .claude/skills with no source in .agents/skills: ${claudeSkill.path}`,
        });
      }
    }
  } else {
    if (fileMap.has("CLAUDE.md")) {
      mirrorValid = false;
      issues.push({
        code: "UNEXPECTED_CLAUDE_MD",
        severity: "error",
        filePath: "CLAUDE.md",
        message:
          "CLAUDE.md should not be generated when neither T3 Code nor Claude Code is selected.",
      });
    }
    for (const claudeSkill of claudeSkillFiles) {
      mirrorValid = false;
      issues.push({
        code: "UNEXPECTED_CLAUDE_SKILL_MIRROR",
        severity: "error",
        filePath: claudeSkill.path,
        message: `Unexpected .claude/skills mirror file when neither T3 Code nor Claude Code is selected: ${claudeSkill.path}`,
      });
    }
  }
  if (mirrorValid) {
    passedChecks.push(
      layout.includeClaudeMd
        ? "CLAUDE.md (@AGENTS.md) and .claude/skills/* mirror verified byte-for-byte"
        : "Single-directory .agents/skills/* layout verified for selected agents",
    );
  }

  // 4. Cross-reference & skill invocation integrity across all Markdown files
  const installedSkillIds = new Set(
    agentSkillEntryFiles
      .map((f) => f.path.match(/^\.agents\/skills\/([^/]+)\/SKILL\.md$/)?.[1])
      .filter((id): id is string => Boolean(id)),
  );

  let refsValid = true;
  for (const file of bundle.files) {
    // Skip verbatim user spec archive: user-supplied PRDs may legitimately mention arbitrary
    // example filenames or slash tokens not part of the generated workflow template.
    if (!file.path.endsWith(".md") || file.path === "context/source-spec.md") {
      continue;
    }

    for (const match of file.content.matchAll(BACKTICK_PATH_REGEX)) {
      const refPath = match[1];
      if (!refPath) continue;
      if (
        refPath.endsWith("/") ||
        refPath.includes("*") ||
        refPath.includes("<")
      ) {
        continue;
      }
      if (!fileMap.has(refPath)) {
        refsValid = false;
        issues.push({
          code: "BROKEN_FILE_REFERENCE",
          severity: "error",
          filePath: file.path,
          message: `${file.path} references '${refPath}', which does not exist in the generated bundle.`,
        });
      }
    }

    for (const match of file.content.matchAll(WORKFLOW_SKILL_CALL_REGEX)) {
      const skillId = match[1];
      if (skillId && !installedSkillIds.has(skillId)) {
        refsValid = false;
        issues.push({
          code: "UNDEFINED_SKILL_REFERENCE",
          severity: "error",
          filePath: file.path,
          message: `${file.path} references '/${skillId}', but .agents/skills/${skillId}/SKILL.md is not in the generated bundle.`,
        });
      }
    }
  }
  if (refsValid) {
    passedChecks.push(
      "Every cross-referenced context path and /skill command resolves cleanly",
    );
  }

  // 5. Living Ledger Day-0 cleanliness + Skill Role Invariants
  let ledgersAndSkillsValid = true;
  const progressTracker = fileMap.get("context/progress-tracker.md");
  if (progressTracker && !progressTracker.content.includes("Day 0")) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "PREPOPULATED_PROGRESS_TRACKER",
      severity: "error",
      filePath: "context/progress-tracker.md",
      message:
        "progress-tracker.md must start at Day 0 (pre-implementation) rather than claiming unbuilt milestones.",
    });
  }

  const lessonsMd = fileMap.get("context/lessons.md");
  if (
    lessonsMd &&
    !lessonsMd.content.includes("No lessons recorded yet (Day 0")
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "PREPOPULATED_LESSONS_LEDGER",
      severity: "error",
      filePath: "context/lessons.md",
      message:
        "context/lessons.md is a living ledger and must start clean on Day 0.",
    });
  }

  const uiRegistry = fileMap.get("context/ui-registry.md");
  if (
    uiRegistry &&
    !uiRegistry.content.includes("No patterns registered yet")
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "PREPOPULATED_UI_REGISTRY",
      severity: "error",
      filePath: "context/ui-registry.md",
      message:
        "ui-registry.md is a living ledger managed by /imprint and must start empty on Day 0.",
    });
  }

  const graphSkill = fileMap.get(".agents/skills/graph/SKILL.md");
  if (graphSkill) {
    for (const state of [
      "`pending`",
      "`ready`",
      "`running`",
      "`blocked`",
      "`failed`",
      "`verified`",
    ]) {
      if (!graphSkill.content.includes(state)) {
        ledgersAndSkillsValid = false;
        issues.push({
          code: "MISSING_GRAPH_STATE",
          severity: "error",
          filePath: ".agents/skills/graph/SKILL.md",
          message: `/graph skill is missing required task state ${state}.`,
        });
      }
    }
  }

  const verifySkill = fileMap.get(".agents/skills/verify/SKILL.md");
  if (
    verifySkill &&
    (!verifySkill.content.includes("Auto-Sync Feature Map") ||
      !verifySkill.content.includes("Unit Tests Alone Never Count"))
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_VERIFY_MODES",
      severity: "error",
      filePath: ".agents/skills/verify/SKILL.md",
      message:
        "/verify skill must enforce automatic feature-map sync ('Auto-Sync Feature Map') and the booted-runtime rule ('Unit Tests Alone Never Count').",
    });
  }

  const architectSkill = fileMap.get(".agents/skills/architect/SKILL.md");
  if (
    architectSkill &&
    !architectSkill.content.includes("Never treat silence as approval")
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_ARCHITECT_APPROVAL_GUARD",
      severity: "error",
      filePath: ".agents/skills/architect/SKILL.md",
      message:
        "/architect skill must explicitly enforce 'Never treat silence as approval'.",
    });
  }

  const diagnoseSkill = fileMap.get(".agents/skills/diagnose/SKILL.md");
  if (
    diagnoseSkill &&
    (!diagnoseSkill.content.includes("Red-Capable") ||
      !diagnoseSkill.content.includes("Revert immediately"))
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_DIAGNOSE_BRANCHES",
      severity: "error",
      filePath: ".agents/skills/diagnose/SKILL.md",
      message:
        "/diagnose skill must include both the Red-Capable bug loop and the 'Revert immediately' performance gate.",
    });
  }

  const rememberSkill = fileMap.get(".agents/skills/remember/SKILL.md");
  if (
    rememberSkill &&
    (!rememberSkill.content.includes("/remember save") ||
      !rememberSkill.content.includes("/remember restore") ||
      !rememberSkill.content.includes("/remember rule") ||
      !rememberSkill.content.includes("Do **not** mark"))
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_REMEMBER_MODES",
      severity: "error",
      filePath: ".agents/skills/remember/SKILL.md",
      message:
        "/remember skill must define save/restore/rule modes and forbid marking tasks verified during save.",
    });
  }

  const startHere = fileMap.get("START-HERE.md");
  if (startHere) {
    for (const skill of bundle.blueprint.workflowConfig.companionSkills) {
      if (!startHere.content.includes(skill.installCommand)) {
        ledgersAndSkillsValid = false;
        issues.push({
          code: "MISSING_COMPANION_SKILL_INSTALL",
          severity: "error",
          filePath: "START-HERE.md",
          message: `START-HERE.md is missing install command for companion skill '${skill.name}': ${skill.installCommand}`,
        });
      }
    }
  }

  const agentsMd = fileMap.get("AGENTS.md");
  if (agentsMd) {
    const requiredTokens = [
      "graphify update .",
      "graphify query",
      "context/progress-tracker.md",
      "context/code-standards.md",
      "Compounding Trust Ratchet",
      "ponytail",
    ];
    for (const token of requiredTokens) {
      if (!agentsMd.content.includes(token)) {
        ledgersAndSkillsValid = false;
        issues.push({
          code: "MISSING_AGENTS_GUARANTEE",
          severity: "error",
          filePath: "AGENTS.md",
          message: `AGENTS.md is missing required workflow guarantee token: '${token}'`,
        });
      }
    }
  }

  const reviewSkill = fileMap.get(".agents/skills/review/SKILL.md");
  if (reviewSkill) {
    const cmds = bundle.blueprint.codeStandards.verificationCommands;
    const requiredReviewTokens = [
      "Anti-Falsification",
      "Comment Hygiene",
      "never actually executed",
      "passing isolated unit tests alone",
      "PASS WITH ISSUES",
      "BLOCKED",
      "graphify query",
      cmds.test,
      cmds.build,
    ];
    for (const token of requiredReviewTokens) {
      if (!reviewSkill.content.includes(token)) {
        ledgersAndSkillsValid = false;
        issues.push({
          code: "MISSING_REVIEW_GUARANTEE",
          severity: "error",
          filePath: ".agents/skills/review/SKILL.md",
          message: `/review skill is missing required verification token: '${token}'`,
        });
      }
    }
  }

  const uiRules = fileMap.get("context/ui-rules.md");
  if (
    bundle.blueprint.stack.hasUi &&
    uiRules &&
    (!uiRules.content.includes("ease-out") ||
      !uiRules.content.includes("scale(0.95)") ||
      !uiRules.content.includes("4px"))
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_UI_CRAFT_RULES",
      severity: "error",
      filePath: "context/ui-rules.md",
      message:
        "context/ui-rules.md must enforce 4px grid, ease-out interaction physics, and scale(0.95) entrance rules.",
    });
  }

  const designSystemSkill = fileMap.get(
    ".agents/skills/design-system/SKILL.md",
  );
  if (
    bundle.blueprint.stack.hasUi &&
    designSystemSkill &&
    (!designSystemSkill.content.includes("5-Line Product Direction") ||
      !designSystemSkill.content.includes("Screenshot") ||
      !designSystemSkill.content.includes("Template Check"))
  ) {
    ledgersAndSkillsValid = false;
    issues.push({
      code: "MISSING_DESIGN_SYSTEM_DIRECTION",
      severity: "error",
      filePath: ".agents/skills/design-system/SKILL.md",
      message:
        "/design-system skill must include the 5-Line Product Direction, Screenshot gap-filling rule, and Template Check.",
    });
  }

  if (ledgersAndSkillsValid) {
    passedChecks.push(
      "Day-0 living ledgers, Compounding Trust Ratchet, CLI-first /verify, /diagnose, /review & Graphify/Ponytail verified",
    );
  }

  // 6. Stack & canonical Graphify path contradiction guard
  const corpus = stackTextCorpus(bundle);
  const usesSupabase = corpus.includes("supabase");
  const usesInsForge = corpus.includes("insforge");
  let stackClean = true;

  for (const file of bundle.files) {
    if (/\.graphify\//i.test(file.content)) {
      stackClean = false;
      issues.push({
        code: "INVALID_GRAPHIFY_INDEX_PATH",
        severity: "error",
        filePath: file.path,
        message: `${file.path} references non-existent '.graphify/' path; canonical Graphify output is 'graphify-out/graph.json'.`,
      });
    }
  }

  if (usesInsForge && !usesSupabase) {
    for (const file of bundle.files) {
      if (file.path === "context/source-spec.md") continue;
      if (/\bsupabase\b/i.test(file.content)) {
        stackClean = false;
        issues.push({
          code: "STACK_CONTRADICTION",
          severity: "error",
          filePath: file.path,
          message: `Stack uses InsForge, but ${file.path} contradicts it by mentioning Supabase.`,
        });
      }
    }
  } else if (usesSupabase && !usesInsForge) {
    for (const file of bundle.files) {
      if (file.path === "context/source-spec.md") continue;
      if (/\binsforge\b/i.test(file.content)) {
        stackClean = false;
        issues.push({
          code: "STACK_CONTRADICTION",
          severity: "error",
          filePath: file.path,
          message: `Stack uses Supabase, but ${file.path} contradicts it by mentioning InsForge.`,
        });
      }
    }
  }
  if (stackClean) {
    passedChecks.push("Zero conflicting backend/provider references across bundle");
  }

  // 7. Source-spec archive consistency, verified SDK guard & verification gate alignment
  let groundingValid = true;

  const hasSourceSpecFile = fileMap.has("context/source-spec.md");
  if (bundle.blueprint.sourceContext && !hasSourceSpecFile) {
    groundingValid = false;
    issues.push({
      code: "MISSING_SOURCE_SPEC_ARCHIVE",
      severity: "error",
      filePath: "context/source-spec.md",
      message:
        "blueprint.sourceContext is present, but context/source-spec.md was not generated.",
    });
  } else if (!bundle.blueprint.sourceContext && hasSourceSpecFile) {
    groundingValid = false;
    issues.push({
      code: "UNEXPECTED_SOURCE_SPEC_ARCHIVE",
      severity: "error",
      filePath: "context/source-spec.md",
      message:
        "context/source-spec.md was generated even though blueprint.sourceContext is absent.",
    });
  }

  const HALLUCINATED_SDK_PATTERNS: { pattern: RegExp; replacement: string }[] =
    [
      {
        pattern: /@insforge\/(?:db|cli|auth|storage)\b/i,
        replacement: "@insforge/sdk",
      },
      {
        pattern: /@supabase\/auth-helpers-(?:nextjs|react)\b/i,
        replacement: "@supabase/ssr",
      },
      {
        pattern: /@tauri-apps\/api\/tauri\b/i,
        replacement: "@tauri-apps/api/core",
      },
    ];

  const isNextAppRouter = /next\.?js/i.test(bundle.blueprint.stack.framework);
  for (const checkPath of [
    "context/library-docs.md",
    "context/architecture.md",
    "context/build-plan.md",
    "context/code-standards.md",
  ]) {
    const file = fileMap.get(checkPath);
    if (!file) continue;

    for (const { pattern, replacement } of HALLUCINATED_SDK_PATTERNS) {
      if (pattern.test(file.content)) {
        groundingValid = false;
        issues.push({
          code: "HALLUCINATED_OR_DEPRECATED_SDK",
          severity: "error",
          filePath: checkPath,
          message: `${checkPath} references an unverified or deprecated package matching ${pattern.source}; use ${replacement} instead.`,
        });
      }
    }

    if (isNextAppRouter && /\bnext\/head\b/i.test(file.content)) {
      groundingValid = false;
      issues.push({
        code: "LEGACY_NEXT_PAGES_API",
        severity: "error",
        filePath: checkPath,
        message: `${checkPath} references legacy Pages Router 'next/head' in a Next.js App Router project.`,
      });
    }
  }

  // Verify build-plan phase verification gates do not reference undeclared npm/pnpm test:* scripts
  const cmds = bundle.blueprint.codeStandards.verificationCommands;
  const declaredCmdText = [
    cmds.install,
    cmds.dev,
    cmds.typecheck ?? "",
    cmds.lint ?? "",
    cmds.test,
    cmds.build,
  ]
    .join(" ")
    .toLowerCase();

  for (const phase of bundle.blueprint.buildPlan.phases) {
    for (const match of phase.verificationGate.matchAll(
      /\b(?:npm\s+run|pnpm(?:\s+run)?|yarn|bun\s+run)\s+(test:[a-z0-9_-]+)\b/gi,
    )) {
      const subScript = match[1]?.toLowerCase();
      if (subScript && !declaredCmdText.includes(subScript)) {
        groundingValid = false;
        issues.push({
          code: "UNDECLARED_VERIFICATION_SCRIPT",
          severity: "error",
          filePath: "context/build-plan.md",
          message: `Phase '${phase.id}' verificationGate references '${match[0]}', which is not declared in context/code-standards.md.`,
        });
      }
    }
  }

  if (groundingValid) {
    passedChecks.push(
      "Source-spec archive, verified SDK names, framework APIs & phase verification gates validated",
    );
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;

  return {
    valid: errorCount === 0,
    checkedFiles: bundle.files.length,
    errorCount,
    warningCount,
    passedChecks,
    issues,
  };
}
