import { describe, expect, it } from "vitest";
import {
  BUILDER_PROFILES,
  STACK_PRESET_LIST,
  clarificationQuestionSchema,
  createBlueprintFromPreset,
  inferPlatformSurface,
  projectBlueprintSchema,
  resolveAgentLayout,
  resolveStackSurface,
  slugifyProjectName,
} from "@/domain";

describe("Core Domain — Builder Profiles, Agent Targets & Stack Presets", () => {
  it("resolves CLAUDE.md and .claude/skills mirror for T3 Code and Claude Code", () => {
    expect(resolveAgentLayout(["codex"])).toMatchObject({
      includeClaudeMd: false,
      mirrorClaudeSkills: false,
      skillDirectories: [".agents/skills"],
    });

    expect(resolveAgentLayout(["antigravity", "codex"])).toMatchObject({
      includeClaudeMd: false,
      mirrorClaudeSkills: false,
      skillDirectories: [".agents/skills"],
    });

    expect(resolveAgentLayout(["t3-code"])).toMatchObject({
      includeClaudeMd: true,
      mirrorClaudeSkills: true,
      skillDirectories: [".agents/skills", ".claude/skills"],
    });

    expect(resolveAgentLayout(["codex", "claude-code"])).toMatchObject({
      includeClaudeMd: true,
      mirrorClaudeSkills: true,
      skillDirectories: [".agents/skills", ".claude/skills"],
    });
  });

  it("enforces Plain-English Teaching rules for first-time builders", () => {
    const firstTime = BUILDER_PROFILES["first-time"];
    expect(firstTime.showJargonExplanations).toBe(true);
    expect(firstTime.defaultToFastTrack).toBe(true);
    expect(firstTime.agentCommunicationRules.length).toBeGreaterThanOrEqual(3);
  });

  it("produces valid ProjectBlueprint instances for every curated stack preset", () => {
    for (const preset of STACK_PRESET_LIST) {
      const blueprint = createBlueprintFromPreset({
        projectName: `Sample ${preset.id} App`,
        tagline: "Test tagline for preset validation",
        overview: "End-to-end sample overview for testing.",
        presetId: preset.id,
        builderProfile: "first-time",
        agentTargets: ["t3-code", "codex"],
      });

      const parsed = projectBlueprintSchema.safeParse(blueprint);
      expect(parsed.success, `Preset ${preset.id} failed schema validation`).toBe(
        true,
      );
      expect(blueprint.stack.hasUi).toBe(preset.hasUi);
      expect(blueprint.stack.surface).toBe(preset.surface);
      expect(Boolean(blueprint.ui)).toBe(preset.hasUi);
    }
  });

  it("supports Desktop (tauri-desktop), CLI (node-cli), and custom platform surface detection", () => {
    const desktopBp = createBlueprintFromPreset({
      projectName: "VaultNote Desktop",
      tagline: "Offline encrypted markdown studio",
      overview: "Cross-platform desktop notes app",
      presetId: "tauri-desktop",
      builderProfile: "intermediate",
      agentTargets: ["t3-code", "codex"],
      inspirationSources: ["https://linear.app", "https://raycast.com"],
    });
    expect(resolveStackSurface(desktopBp.stack)).toBe("desktop");
    expect(desktopBp.ui?.inspirationSources).toEqual([
      "https://linear.app",
      "https://raycast.com",
    ]);

    const cliBp = createBlueprintFromPreset({
      projectName: "ShipFast CLI",
      tagline: "Release automation CLI",
      overview: "Command-line release tool",
      presetId: "node-cli",
      builderProfile: "experienced",
      agentTargets: ["codex"],
    });
    expect(resolveStackSurface(cliBp.stack)).toBe("cli");
    expect(cliBp.stack.hasUi).toBe(false);
    expect(cliBp.ui).toBeUndefined();

    expect(
      inferPlatformSurface({
        presetId: "custom",
        hasUi: true,
        framework: "Flutter + Dart",
        deployment: "App Store & Google Play",
      }),
    ).toBe("mobile");
    expect(
      inferPlatformSurface({
        presetId: "custom",
        hasUi: true,
        framework: "Electron + React",
      }),
    ).toBe("desktop");
    expect(
      inferPlatformSurface({
        presetId: "custom",
        hasUi: false,
        framework: "Cobra Go CLI",
      }),
    ).toBe("cli");
  });

  it("remains backwards-compatible with saved v2 blueprints omitting stack.surface & ui.inspirationSources", () => {
    const modern = createBlueprintFromPreset({
      projectName: "Legacy Saved App",
      tagline: "Saved before v3",
      overview: "Existing saved blueprint in database",
      presetId: "nextjs-insforge",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    const legacyPayload = {
      ...modern,
      stack: { ...modern.stack, surface: undefined },
      ui: modern.ui
        ? {
            designDirection: modern.ui.designDirection,
            componentLibrary: modern.ui.componentLibrary,
            tokens: modern.ui.tokens,
            interactionRules: modern.ui.interactionRules,
            responsiveBreakpoints: modern.ui.responsiveBreakpoints,
            accessibilityRules: modern.ui.accessibilityRules,
          }
        : undefined,
    };

    const parsed = projectBlueprintSchema.parse(legacyPayload);
    expect(resolveStackSurface(parsed.stack)).toBe("web");
    expect(parsed.ui?.inspirationSources ?? []).toEqual([]);
  });
});

describe("ProjectBlueprint Zod Schema invariants", () => {
  it("rejects UI stack when ui section is omitted", () => {
    const valid = createBlueprintFromPreset({
      projectName: "Hospital Manager",
      tagline: "Manage wards and patients",
      overview: "Hospital management platform",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    const invalid = { ...valid, ui: undefined };
    const result = projectBlueprintSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects non-UI stack when ui section is unexpectedly provided", () => {
    const validApi = createBlueprintFromPreset({
      projectName: "Billing Worker API",
      tagline: "Headless billing engine",
      overview: "FastAPI billing processor",
      presetId: "python-fastapi",
      builderProfile: "experienced",
      agentTargets: ["codex"],
    });

    const withUnexpectedUi = {
      ...validApi,
      ui: {
        designDirection: "Clean",
        componentLibrary: "None",
        tokens: {
          primaryColor: "Blue",
          neutralPalette: "Slate",
          accentColor: "Emerald",
          fontSans: "Inter",
          fontMono: "JetBrains Mono",
          radiusScale: "0.5rem",
        },
        interactionRules: ["Loading states"],
        responsiveBreakpoints: ["Desktop"],
        accessibilityRules: ["AA contrast"],
      },
    };

    const result = projectBlueprintSchema.safeParse(withUnexpectedUi);
    expect(result.success).toBe(false);
  });

  it("requires both graphify and ponytail in workflowConfig.companionSkills", () => {
    const valid = createBlueprintFromPreset({
      projectName: "Church Portal",
      tagline: "Community management",
      overview: "Church member directory and events",
      presetId: "nextjs-insforge",
      builderProfile: "intermediate",
      agentTargets: ["antigravity", "claude-code"],
    });

    const missingPonytail = {
      ...valid,
      workflowConfig: {
        ...valid.workflowConfig,
        companionSkills: valid.workflowConfig.companionSkills.filter(
          (skill) => skill.id !== "ponytail",
        ),
      },
    };

    expect(projectBlueprintSchema.safeParse(missingPonytail).success).toBe(
      false,
    );
  });

  it("rejects invalid slugs and duplicate agentTargets", () => {
    const valid = createBlueprintFromPreset({
      projectName: "Clinic App",
      tagline: "Clinic scheduling",
      overview: "Appointment booking for clinics",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    const badSlug = {
      ...valid,
      project: { ...valid.project, slug: "Clinic App!" },
    };
    expect(projectBlueprintSchema.safeParse(badSlug).success).toBe(false);

    const dupAgents = {
      ...valid,
      agentTargets: ["t3-code", "t3-code"],
    };
    expect(projectBlueprintSchema.safeParse(dupAgents).success).toBe(false);
  });

  it("slugifies arbitrary project names cleanly", () => {
    expect(slugifyProjectName("Hospital Management App!")).toBe(
      "hospital-management-app",
    );
    expect(slugifyProjectName("   ")).toBe("my-project");
  });

  it("validates clarification cards require exactly one recommended option", () => {
    const validCard = {
      id: "database-choice",
      topic: "Database & Auth",
      question: "Where should your app store user accounts and data?",
      whyItMatters:
        "This decides where user logins and records live and affects your free hosting limits.",
      options: [
        {
          id: "supabase",
          label: "Supabase (Recommended)",
          description: "Generous free tier, Postgres database, built-in Auth.",
          recommended: true,
        },
        {
          id: "insforge",
          label: "InsForge",
          description: "AI-native backend platform with Postgres and Auth.",
          recommended: false,
        },
      ],
      allowCustomInput: true,
    };

    expect(clarificationQuestionSchema.safeParse(validCard).success).toBe(true);

    const zeroRecommended = {
      ...validCard,
      options: validCard.options.map((opt) => ({ ...opt, recommended: false })),
    };
    expect(clarificationQuestionSchema.safeParse(zeroRecommended).success).toBe(
      false,
    );
  });
});
