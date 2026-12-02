import { describe, expect, it } from "vitest";
import {
  STACK_PRESET_LIST,
  createBlueprintFromPreset,
  type AgentTargetId,
  type BuilderProfileId,
} from "@/domain";
import { renderProjectBundle, validateGeneratedBundle } from "@/engine";

describe("Deterministic Template Engine & Static Validator", () => {
  it("renders and validates cleanly for every curated stack preset", () => {
    for (const preset of STACK_PRESET_LIST) {
      const blueprint = createBlueprintFromPreset({
        projectName: `Demo ${preset.id}`,
        tagline: "End-to-end test project",
        overview: "Verifies deterministic rendering for every stack preset.",
        presetId: preset.id,
        builderProfile: "first-time",
        agentTargets: ["t3-code", "codex"],
      });

      const bundle = renderProjectBundle(blueprint);
      const report = validateGeneratedBundle(bundle);

      expect(
        report.valid,
        `Preset ${preset.id} failed validation: ${JSON.stringify(report.issues)}`,
      ).toBe(true);
      expect(report.errorCount).toBe(0);
    }
  });

  it("includes UI files and /imprint + /ui-refine only when stack.hasUi is true", () => {
    const uiBlueprint = createBlueprintFromPreset({
      projectName: "Hospital Care Hub",
      tagline: "Clinic and ward management",
      overview: "Web application for hospital staff and patients.",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });
    const uiBundle = renderProjectBundle(uiBlueprint);
    const uiPaths = new Set(uiBundle.files.map((f) => f.path));

    expect(uiPaths.has("context/ui-tokens.md")).toBe(true);
    expect(uiPaths.has("context/ui-rules.md")).toBe(true);
    expect(uiPaths.has("context/ui-registry.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/design-system/SKILL.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/imprint/SKILL.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/ui-refine/SKILL.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/diagnose/SKILL.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/verify/SKILL.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/verify/features/README.md")).toBe(true);
    expect(uiPaths.has(".agents/skills/performance-review/SKILL.md")).toBe(
      false,
    );
    expect(validateGeneratedBundle(uiBundle).valid).toBe(true);

    const apiBlueprint = createBlueprintFromPreset({
      projectName: "Invoice Sync Engine",
      tagline: "Headless billing automation API",
      overview: "Python FastAPI service with no frontend UI.",
      presetId: "python-fastapi",
      builderProfile: "experienced",
      agentTargets: ["codex"],
    });
    const apiBundle = renderProjectBundle(apiBlueprint);
    const apiPaths = new Set(apiBundle.files.map((f) => f.path));

    expect(apiPaths.has("context/ui-tokens.md")).toBe(false);
    expect(apiPaths.has("context/ui-rules.md")).toBe(false);
    expect(apiPaths.has("context/ui-registry.md")).toBe(false);
    expect(apiPaths.has(".agents/skills/design-system/SKILL.md")).toBe(false);
    expect(apiPaths.has(".agents/skills/imprint/SKILL.md")).toBe(false);
    expect(apiPaths.has(".agents/skills/ui-refine/SKILL.md")).toBe(false);
    expect(apiPaths.has(".agents/skills/diagnose/SKILL.md")).toBe(true);
    expect(apiPaths.has(".agents/skills/verify/SKILL.md")).toBe(true);
    expect(validateGeneratedBundle(apiBundle).valid).toBe(true);
  });

  it("renders surface-tailored /verify harnesses across web, mobile, desktop, cli, and api surfaces and injects inspiration sources", () => {
    const surfaceExpectations = [
      { presetId: "nextjs-insforge" as const, marker: "Playwright" },
      { presetId: "expo-supabase" as const, marker: "Maestro" },
      { presetId: "tauri-desktop" as const, marker: "cargo test" },
      { presetId: "node-cli" as const, marker: "mkdtemp" },
      { presetId: "python-fastapi" as const, marker: "HTTP/ASGI/httptest" },
    ];

    for (const { presetId, marker } of surfaceExpectations) {
      const bp = createBlueprintFromPreset({
        projectName: `Surface ${presetId}`,
        tagline: "Multi-surface verification harness check",
        overview: "Checks platform-specific verification guidance.",
        presetId,
        builderProfile: "intermediate",
        agentTargets: ["t3-code"],
      });
      const bundle = renderProjectBundle(bp);
      const verifySkill = bundle.files.find(
        (f) => f.path === ".agents/skills/verify/SKILL.md",
      )!;
      expect(verifySkill.content).toContain(marker);
      expect(
        bundle.files.some((f) =>
          f.path.startsWith(".claude/skills/verify/features/"),
        ),
      ).toBe(true);
      expect(validateGeneratedBundle(bundle).valid).toBe(true);
    }

    const inspiredBp = createBlueprintFromPreset({
      projectName: "Linear Craft App",
      tagline: "High-precision issue tracker",
      overview: "Web tracker with custom inspiration sources.",
      presetId: "nextjs-supabase",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
    });
    const withInspiration = {
      ...inspiredBp,
      ui: {
        ...inspiredBp.ui!,
        inspirationSources: [
          "https://linear.app",
          "Crisp 1px borders with zero native dropdowns",
        ],
      },
    };
    const inspiredBundle = renderProjectBundle(withInspiration);
    const uiTokens = inspiredBundle.files.find(
      (f) => f.path === "context/ui-tokens.md",
    )!;
    expect(uiTokens.content).toContain("https://linear.app");
    expect(validateGeneratedBundle(inspiredBundle).valid).toBe(true);
  });

  it("mirrors CLAUDE.md and .claude/skills/* only when T3 Code or Claude Code is selected", () => {
    const codexOnly = renderProjectBundle(
      createBlueprintFromPreset({
        projectName: "CLI Tool",
        tagline: "Fast Go CLI",
        overview: "Developer CLI built with Go",
        presetId: "go-api",
        builderProfile: "experienced",
        agentTargets: ["codex", "antigravity"],
      }),
    );

    expect(codexOnly.files.some((f) => f.path === "CLAUDE.md")).toBe(false);
    expect(
      codexOnly.files.some((f) => f.path.startsWith(".claude/skills/")),
    ).toBe(false);
    expect(validateGeneratedBundle(codexOnly).valid).toBe(true);

    const withClaudeTargets: AgentTargetId[][] = [
      ["t3-code"],
      ["claude-code"],
      ["codex", "claude-code"],
    ];

    for (const targets of withClaudeTargets) {
      const bundle = renderProjectBundle(
        createBlueprintFromPreset({
          projectName: "Dual Agent App",
          tagline: "Multi-agent workflow",
          overview: "Web app using Claude/T3 mirroring",
          presetId: "nextjs-supabase",
          builderProfile: "intermediate",
          agentTargets: targets,
        }),
      );

      const claudeMd = bundle.files.find((f) => f.path === "CLAUDE.md");
      expect(claudeMd?.content.trim()).toBe("@AGENTS.md");

      const agentSkills = bundle.files.filter((f) =>
        f.path.startsWith(".agents/skills/"),
      );
      const claudeSkills = bundle.files.filter((f) =>
        f.path.startsWith(".claude/skills/"),
      );
      expect(claudeSkills.length).toBe(agentSkills.length);
      expect(validateGeneratedBundle(bundle).valid).toBe(true);
    }
  });

  it("adapts AGENTS.md and START-HERE.md communication rules to each Builder Profile", () => {
    const profiles: BuilderProfileId[] = [
      "first-time",
      "intermediate",
      "experienced",
    ];

    for (const profile of profiles) {
      const bundle = renderProjectBundle(
        createBlueprintFromPreset({
          projectName: "Church Directory",
          tagline: "Member and event portal",
          overview: "Portal built on InsForge",
          presetId: "nextjs-insforge",
          builderProfile: profile,
          agentTargets: ["t3-code"],
        }),
      );

      const startHere = bundle.files.find((f) => f.path === "START-HERE.md")!;
      expect(startHere.content).toContain("npx skills add safishamsi/graphify");
      expect(startHere.content).toContain(
        "npx skills add DietrichGebert/ponytail",
      );
      expect(validateGeneratedBundle(bundle).valid).toBe(true);
    }

    const beginnerBundle = renderProjectBundle(
      createBlueprintFromPreset({
        projectName: "First App",
        tagline: "Habit tracker",
        overview: "Simple habit tracker",
        presetId: "nextjs-supabase",
        builderProfile: "first-time",
        agentTargets: ["t3-code"],
      }),
    );
    const agentsMd = beginnerBundle.files.find((f) => f.path === "AGENTS.md")!;
    expect(agentsMd.content).toContain("plain, everyday English");
  });

  it("catches broken cross-references, CLAUDE.md drift, missing skills, and stack contradictions", () => {
    const base = renderProjectBundle(
      createBlueprintFromPreset({
        projectName: "InsForge Portal",
        tagline: "InsForge-backed web app",
        overview: "Uses InsForge for auth and database",
        presetId: "nextjs-insforge",
        builderProfile: "intermediate",
        agentTargets: ["t3-code"],
      }),
    );

    // 1. Broken file reference + undefined skill reference
    const brokenRefBundle = {
      ...base,
      files: base.files.map((f) =>
        f.path === "AGENTS.md"
          ? {
              ...f,
              content: `${f.content}\nSee \`context/does-not-exist.md\`.\n`,
            }
          : f,
      ),
    };
    const brokenRefReport = validateGeneratedBundle(brokenRefBundle);
    expect(brokenRefReport.valid).toBe(false);
    expect(
      brokenRefReport.issues.some((i) => i.code === "BROKEN_FILE_REFERENCE"),
    ).toBe(true);

    // 2. CLAUDE.md drift
    const badClaudeBundle = {
      ...base,
      files: base.files.map((f) =>
        f.path === "CLAUDE.md" ? { ...f, content: "# Duplicated rules\n" } : f,
      ),
    };
    const badClaudeReport = validateGeneratedBundle(badClaudeBundle);
    expect(badClaudeReport.valid).toBe(false);
    expect(
      badClaudeReport.issues.some((i) => i.code === "INVALID_CLAUDE_MD"),
    ).toBe(true);

    // 3. Skill mirror drift
    const driftMirrorBundle = {
      ...base,
      files: base.files.map((f) =>
        f.path === ".claude/skills/review/SKILL.md"
          ? { ...f, content: `${f.content}\nExtra drifted line\n` }
          : f,
      ),
    };
    const driftMirrorReport = validateGeneratedBundle(driftMirrorBundle);
    expect(driftMirrorReport.valid).toBe(false);
    expect(
      driftMirrorReport.issues.some(
        (i) => i.code === "CLAUDE_SKILL_MIRROR_DRIFT",
      ),
    ).toBe(true);

    // 4. Stack contradiction (InsForge stack mentioning Supabase)
    const contradictedStackBundle = {
      ...base,
      files: base.files.map((f) =>
        f.path === "context/architecture.md"
          ? {
              ...f,
              content: `${f.content}\nFallback: configure Supabase RLS.\n`,
            }
          : f,
      ),
    };
    const stackReport = validateGeneratedBundle(contradictedStackBundle);
    expect(stackReport.valid).toBe(false);
    expect(
      stackReport.issues.some((i) => i.code === "STACK_CONTRADICTION"),
    ).toBe(true);
  });
});
