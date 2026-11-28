import { MockLanguageModelV1 } from "ai/test";
import JSZip from "jszip";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireAuthSession } = vi.hoisted(() => ({
  mockRequireAuthSession: vi.fn(),
}));

vi.mock("@/lib/insforge/server", async () => {
  class UnauthorizedError extends Error {
    constructor(message = "Authentication required. Please sign in.") {
      super(message);
      this.name = "UnauthorizedError";
    }
  }
  return {
    UnauthorizedError,
    requireAuthSession: mockRequireAuthSession,
  };
});
import {
  analyzeSpecification,
  generateProjectBlueprint,
  tweakProjectBlueprint,
} from "@/ai";
import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as generatePost } from "@/app/api/generate/route";
import { POST as ingestPost } from "@/app/api/ingest/route";
import { POST as tweakPost } from "@/app/api/tweak/route";
import {
  createBlueprintFromPreset,
  type AgentTargetId,
  type BuilderProfileId,
  type ClarificationRound,
  type ProjectBlueprint,
  type StackPresetId,
} from "@/domain";
import { validateGeneratedBundle } from "@/engine";
import { packageBundleAsZip } from "@/export";
import { SAMPLE_SPECS } from "@/ingest";

function mockModelReturning(payload: unknown): MockLanguageModelV1 {
  return new MockLanguageModelV1({
    defaultObjectGenerationMode: "json",
    doGenerate: async () => ({
      rawCall: { rawPrompt: null, rawSettings: {} },
      finishReason: "stop",
      usage: { promptTokens: 200, completionTokens: 450 },
      text: JSON.stringify(payload),
    }),
  });
}

interface BenchmarkScenario {
  name: string;
  specText: string;
  projectName: string;
  expectedSlug: string;
  presetId: StackPresetId;
  builderProfile: BuilderProfileId;
  agentTargets: AgentTargetId[];
  expectUi: boolean;
  expectClaudeMirror: boolean;
  mustContainInArch: string;
  mustNotContainAnywhere?: RegExp;
}

const BENCHMARK_SCENARIOS: readonly BenchmarkScenario[] = [
  {
    name: "CareFlow Hospital Management (Beginner · T3 Code + Codex · Next.js + Supabase)",
    specText: SAMPLE_SPECS[0]!.specText,
    projectName: "CareFlow Hospital",
    expectedSlug: "careflow-hospital",
    presetId: "nextjs-supabase",
    builderProfile: "first-time",
    agentTargets: ["t3-code", "codex"],
    expectUi: true,
    expectClaudeMirror: true,
    mustContainInArch: "Supabase",
    mustNotContainAnywhere: /\binsforge\b/i,
  },
  {
    name: "GraceConnect Church Hub (Intermediate · Antigravity + Claude Code · Next.js + InsForge)",
    specText: SAMPLE_SPECS[1]!.specText,
    projectName: "GraceConnect Hub",
    expectedSlug: "graceconnect-hub",
    presetId: "nextjs-insforge",
    builderProfile: "intermediate",
    agentTargets: ["antigravity", "claude-code"],
    expectUi: true,
    expectClaudeMirror: true,
    mustContainInArch: "InsForge",
    mustNotContainAnywhere: /\bsupabase\b/i,
  },
  {
    name: "LedgerPulse Headless Invoice API (Experienced · Codex only · Python + FastAPI)",
    specText: SAMPLE_SPECS[2]!.specText,
    projectName: "LedgerPulse API",
    expectedSlug: "ledgerpulse-api",
    presetId: "python-fastapi",
    builderProfile: "experienced",
    agentTargets: ["codex"],
    expectUi: false,
    expectClaudeMirror: false,
    mustContainInArch: "FastAPI",
  },
  {
    name: "FieldTrack Mobile Companion (Beginner · Antigravity only · Expo + Supabase)",
    specText:
      "Mobile app for field technicians on iOS and Android to view assigned jobs, log photos, and sync status updates.",
    projectName: "FieldTrack Mobile",
    expectedSlug: "fieldtrack-mobile",
    presetId: "expo-supabase",
    builderProfile: "first-time",
    agentTargets: ["antigravity"],
    expectUi: true,
    expectClaudeMirror: false,
    mustContainInArch: "Expo",
    mustNotContainAnywhere: /\binsforge\b/i,
  },
];

describe("Phase 5 — End-to-End Benchmark Spec Evals & ZIP Verification", () => {
  for (const scenario of BENCHMARK_SCENARIOS) {
    it(`passes full E2E pipeline & ZIP archive audit: ${scenario.name}`, async () => {
      // Step 1: Clarification card analysis
      const sampleRound: ClarificationRound = {
        roundNumber: 1,
        summary: `Clarification check for ${scenario.projectName}`,
        detectedDecisions: ["Core workflows identified from spec"],
        questions: [
          {
            id: "deploy-target",
            topic: "Deployment",
            question: "How would you like to deploy the initial MVP?",
            whyItMatters:
              "Sets deployment configuration and environment rules in architecture.md.",
            options: [
              {
                id: "default-cloud",
                label: "Managed Cloud Free Tier (Recommended)",
                description: "Fastest path from repository to live URL.",
                recommended: true,
              },
              {
                id: "self-hosted",
                label: "Self-Hosted Docker",
                description: "Run on your own VPS or container host.",
                recommended: false,
              },
            ],
            allowCustomInput: true,
          },
        ],
      };

      const round = await analyzeSpecification({
        modelOverride: mockModelReturning(sampleRound),
        specText: scenario.specText,
        builderProfile: scenario.builderProfile,
        agentTargets: scenario.agentTargets,
        roundNumber: 1,
      });
      expect(round.questions).toHaveLength(1);

      // Step 2: Canonical blueprint synthesis -> deterministic assembly -> static validation
      const blueprintFixture: ProjectBlueprint = createBlueprintFromPreset({
        projectName: scenario.projectName,
        tagline: `Benchmark tagline for ${scenario.projectName}`,
        overview: scenario.specText.slice(0, 240),
        presetId: scenario.presetId,
        builderProfile: scenario.builderProfile,
        agentTargets: scenario.agentTargets,
      });

      const generated = await generateProjectBlueprint({
        modelOverride: mockModelReturning(blueprintFixture),
        specText: scenario.specText,
        builderProfile: scenario.builderProfile,
        agentTargets: scenario.agentTargets,
        clarificationAnswers: [
          {
            questionId: "deploy-target",
            topic: "Deployment",
            question: round.questions[0]!.question,
            selectedOptionLabel: round.questions[0]!.options[0]!.label,
          },
        ],
      });

      expect(generated.validation.valid).toBe(true);
      expect(generated.validation.errorCount).toBe(0);
      expect(generated.bundle.projectSlug).toBe(scenario.expectedSlug);

      // Step 3: Package into ready-to-open .zip and inspect unzipped archive contents
      const packaged = await packageBundleAsZip(generated.bundle);
      expect(packaged.fileName).toBe(`${scenario.expectedSlug}.zip`);

      const archive = await JSZip.loadAsync(packaged.bytes);
      const archivePaths = Object.keys(archive.files).filter(
        (p) => !archive.files[p]?.dir,
      );

      // Every file in the archive MUST live under `<expectedSlug>/`
      for (const path of archivePaths) {
        expect(path.startsWith(`${scenario.expectedSlug}/`)).toBe(true);
      }

      const readZipText = async (relPath: string) => {
        const entry = archive.file(`${scenario.expectedSlug}/${relPath}`);
        return entry ? entry.async("string") : null;
      };

      const startHere = await readZipText("START-HERE.md");
      const agentsMd = await readZipText("AGENTS.md");
      const claudeMd = await readZipText("CLAUDE.md");
      const archMd = await readZipText("context/architecture.md");
      const reviewSkill = await readZipText(".agents/skills/review/SKILL.md");

      expect(startHere).toContain("npx skills add safishamsi/graphify");
      expect(startHere).toContain("npx skills add DietrichGebert/ponytail");
      expect(agentsMd).toContain("graphify update .");
      expect(agentsMd).toContain("graphify query");
      expect(archMd).toContain(scenario.mustContainInArch);
      expect(reviewSkill).toContain("Anti-Falsification");

      // UI expectations
      const uiTokens = await readZipText("context/ui-tokens.md");
      const imprintSkill = await readZipText(".agents/skills/imprint/SKILL.md");
      expect(uiTokens !== null).toBe(scenario.expectUi);
      expect(imprintSkill !== null).toBe(scenario.expectUi);

      // Claude / T3 mirror expectations
      const claudeReviewMirror = await readZipText(
        ".claude/skills/review/SKILL.md",
      );
      if (scenario.expectClaudeMirror) {
        expect(claudeMd?.trim()).toBe("@AGENTS.md");
        expect(claudeReviewMirror).toBe(reviewSkill);
      } else {
        expect(claudeMd).toBeNull();
        expect(claudeReviewMirror).toBeNull();
      }

      // Contradiction check across every unzipped file
      if (scenario.mustNotContainAnywhere) {
        for (const fullPath of archivePaths) {
          const text = await archive.file(fullPath)!.async("string");
          expect(scenario.mustNotContainAnywhere.test(text)).toBe(false);
        }
      }
    });
  }

  it("verifies Quick-Tweak preserves 0 validation errors when adding an external service", async () => {
    const initial = createBlueprintFromPreset({
      projectName: "PayFlow Store",
      tagline: "Digital storefront",
      overview: "Online store built on Next.js and Supabase",
      presetId: "nextjs-supabase",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
    });

    const tweakedFixture: ProjectBlueprint = {
      ...initial,
      stack: {
        ...initial.stack,
        additionalServices: ["Paystack Payments"],
        packages: [
          ...initial.stack.packages,
          {
            name: "paystack-sdk",
            purpose: "Server-side Paystack checkout & webhook verification",
          },
        ],
      },
      architecture: {
        ...initial.architecture,
        externalIntegrations: [
          {
            name: "Paystack",
            purpose: "Card and bank transfer checkout + signed webhooks",
            adapterBoundary: "src/server/billing/paystack-adapter.ts",
          },
        ],
      },
    };

    const tweaked = await tweakProjectBlueprint({
      modelOverride: mockModelReturning(tweakedFixture),
      currentBlueprint: initial,
      tweakRequest: "Add Paystack billing and webhook adapter rules",
    });

    expect(tweaked.validation.valid).toBe(true);
    expect(validateGeneratedBundle(tweaked.bundle).errorCount).toBe(0);

    const arch = tweaked.bundle.files.find(
      (f) => f.path === "context/architecture.md",
    );
    const libs = tweaked.bundle.files.find(
      (f) => f.path === "context/library-docs.md",
    );
    expect(arch?.content).toContain("Paystack");
    expect(libs?.content).toContain("paystack-sdk");
  });
});

describe("Phase 5 — Stateless Route Handler HTTP Integration Tests", () => {
  beforeEach(() => {
    mockRequireAuthSession.mockResolvedValue({
      user: { id: "user-test-1", email: "builder@example.com" },
      profile: null,
    });
  });

  it("blocks unauthenticated callers on all generator API routes with HTTP 401", async () => {
    const { UnauthorizedError } = await import("@/lib/insforge/server");
    mockRequireAuthSession.mockRejectedValue(new UnauthorizedError());

    const form = new FormData();
    expect(
      (
        await ingestPost(
          new Request("http://localhost/api/ingest", {
            method: "POST",
            body: form,
          }),
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await analyzePost(
          new Request("http://localhost/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await generatePost(
          new Request("http://localhost/api/generate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await tweakPost(
          new Request("http://localhost/api/tweak", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(401);
  });

  it("POST /api/ingest extracts uploaded .md files and rejects missing files", async () => {
    const emptyForm = new FormData();
    const badRes = await ingestPost(
      new Request("http://localhost/api/ingest", {
        method: "POST",
        body: emptyForm,
      }),
    );
    expect(badRes.status).toBe(400);

    const validForm = new FormData();
    validForm.append(
      "file",
      new File(["# Clinic Spec\n\nPatient booking workflow."], "clinic.md", {
        type: "text/markdown",
      }),
    );
    const okRes = await ingestPost(
      new Request("http://localhost/api/ingest", {
        method: "POST",
        body: validForm,
      }),
    );
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as {
      extension: string;
      wordCount: number;
    };
    expect(body.extension).toBe(".md");
    expect(body.wordCount).toBe(6);
  });

  it("POST /api/analyze, /api/generate, and /api/tweak enforce strict Zod request validation", async () => {
    const badAnalyze = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: { provider: "google", apiKey: "short" },
          specText: "too short",
          builderProfile: "first-time",
          agentTargets: ["t3-code"],
        }),
      }),
    );
    expect(badAnalyze.status).toBe(400);

    const badGenerate = await generatePost(
      new Request("http://localhost/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: { provider: "openai", apiKey: "" },
          specText: "short",
          builderProfile: "first-time",
          agentTargets: [],
        }),
      }),
    );
    expect(badGenerate.status).toBe(400);

    const badTweak = await tweakPost(
      new Request("http://localhost/api/tweak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: { provider: "anthropic", apiKey: "sk-ant-validlength123" },
          currentBlueprint: {},
          tweakRequest: "ok",
        }),
      }),
    );
    expect(badTweak.status).toBe(400);
  });
});
