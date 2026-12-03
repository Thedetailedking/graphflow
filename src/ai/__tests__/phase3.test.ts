import { zodSchema } from "ai";
import { MockLanguageModelV1 } from "ai/test";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  analyzeSpecification,
  buildGenerateBlueprintPrompt,
  createByokModel,
  extractAndParseJson,
  generateProjectBlueprint,
  isModelAvailabilityError,
  normalizeBlueprint,
  normalizeClarificationRound,
  parseInspirationSources,
  rankDiscoveredModels,
  sanitizeAiError,
  tweakProjectBlueprint,
} from "@/ai";
import {
  AGENT_TARGETS,
  clarificationRoundSchema,
  createBlueprintFromPreset,
  projectBlueprintSchema,
  type ClarificationRound,
} from "@/domain";
import { renderProjectBundle } from "@/engine";
import { BundleExportError, packageBundleAsZip } from "@/export";
import {
  extractSpecFromBuffer,
  MAX_SPEC_FILE_BYTES,
  SAMPLE_SPECS,
  SpecIngestionError,
} from "@/ingest";

function createJsonMockModel(payload: unknown): MockLanguageModelV1 {
  return new MockLanguageModelV1({
    defaultObjectGenerationMode: "json",
    doGenerate: async () => ({
      rawCall: { rawPrompt: null, rawSettings: {} },
      finishReason: "stop",
      usage: { promptTokens: 120, completionTokens: 240 },
      text: JSON.stringify(payload),
    }),
  });
}

async function createMinimalDocxBuffer(paragraphText: string): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p>
  </w:body>
</w:document>`,
  );

  return zip.generateAsync({ type: "uint8array" });
}

describe("Phase 3 — Spec Ingestion (.md, .txt, .docx, validation)", () => {
  it("extracts and normalizes Markdown and plain text specs", async () => {
    const raw = new TextEncoder().encode("# CareFlow\r\n\r\n\r\nBuild a clinic portal.\r\n");
    const result = await extractSpecFromBuffer("careflow-prd.md", raw);

    expect(result.extension).toBe(".md");
    expect(result.text).toBe("# CareFlow\n\nBuild a clinic portal.");
    expect(result.wordCount).toBe(6);
  });

  it("extracts readable text from a real .docx buffer via mammoth", async () => {
    const docxBytes = await createMinimalDocxBuffer(
      "Hospital management system specification for clinic scheduling.",
    );
    const result = await extractSpecFromBuffer("hospital-spec.docx", docxBytes);

    expect(result.extension).toBe(".docx");
    expect(result.text).toContain("Hospital management system specification");
    expect(result.wordCount).toBe(7);
  });

  it("rejects unsupported extensions, oversized files, and empty files", async () => {
    await expect(
      extractSpecFromBuffer("diagram.png", new Uint8Array([1, 2, 3])),
    ).rejects.toMatchObject({
      name: "SpecIngestionError",
      code: "UNSUPPORTED_FORMAT",
    } satisfies Partial<SpecIngestionError>);

    await expect(
      extractSpecFromBuffer("huge.txt", new Uint8Array(MAX_SPEC_FILE_BYTES + 1)),
    ).rejects.toMatchObject({
      code: "FILE_TOO_LARGE",
    });

    await expect(
      extractSpecFromBuffer("blank.md", new TextEncoder().encode("   \n\n  ")),
    ).rejects.toMatchObject({
      code: "EMPTY_CONTENT",
    });
  });

  it("includes curated sample specs ready for 1-click test-drives", () => {
    expect(SAMPLE_SPECS.length).toBeGreaterThanOrEqual(3);
    for (const sample of SAMPLE_SPECS) {
      expect(sample.specText.length).toBeGreaterThan(100);
    }
  });
});

describe("Phase 3 — ZIP Archive Packaging", () => {
  it("packages a validated bundle into a ready-to-open <project-slug>/ ZIP", async () => {
    const blueprint = createBlueprintFromPreset({
      projectName: "CareFlow Clinic",
      tagline: "Outpatient scheduling and intake",
      overview: "Web portal for clinic staff",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code", "codex"],
    });
    const bundle = renderProjectBundle(blueprint);
    const packaged = await packageBundleAsZip(bundle);

    expect(packaged.fileName).toBe("careflow-clinic.zip");
    expect(packaged.validation.valid).toBe(true);
    expect(packaged.bytes.byteLength).toBeGreaterThan(1000);

    const reopened = await JSZip.loadAsync(packaged.bytes);
    expect(reopened.file("careflow-clinic/START-HERE.md")).not.toBeNull();
    expect(reopened.file("careflow-clinic/AGENTS.md")).not.toBeNull();
    expect(reopened.file("careflow-clinic/CLAUDE.md")).not.toBeNull();
    expect(
      reopened.file("careflow-clinic/.agents/skills/review/SKILL.md"),
    ).not.toBeNull();
    expect(
      reopened.file("careflow-clinic/.claude/skills/review/SKILL.md"),
    ).not.toBeNull();
    expect(
      reopened.file("careflow-clinic/.graph/runs/.gitkeep"),
    ).not.toBeNull();
  });

  it("refuses to export an invalid bundle", async () => {
    const blueprint = createBlueprintFromPreset({
      projectName: "Broken Export",
      tagline: "Invalid bundle check",
      overview: "Tests export guard",
      presetId: "nextjs-supabase",
      builderProfile: "experienced",
      agentTargets: ["t3-code"],
    });
    const bundle = renderProjectBundle(blueprint);
    const broken = {
      ...bundle,
      files: bundle.files.filter((f) => f.path !== "CLAUDE.md"),
    };

    await expect(packageBundleAsZip(broken)).rejects.toBeInstanceOf(
      BundleExportError,
    );
  });
});

describe("Phase 3 — Stateless BYOK AI Pipeline", () => {
  it("runs analyzeSpecification and returns validated clickable clarification cards", async () => {
    const mockRound: ClarificationRound = {
      roundNumber: 1,
      summary: "We identified your core clinic workflows and need 1 stack decision.",
      detectedDecisions: ["Web application for receptionists, doctors, and admins"],
      questions: [
        {
          id: "backend-choice",
          topic: "Database & Login",
          question: "Where should patient records and staff logins be stored?",
          whyItMatters:
            "Choosing an AI-friendly database with a free tier lets you build and launch without upfront hosting costs.",
          options: [
            {
              id: "supabase",
              label: "Supabase (Recommended)",
              description: "PostgreSQL database + built-in Auth with generous free tier.",
              recommended: true,
            },
            {
              id: "insforge",
              label: "InsForge",
              description: "AI-native PostgreSQL + Auth backend platform.",
              recommended: false,
            },
          ],
          allowCustomInput: true,
        },
      ],
    };

    const result = await analyzeSpecification({
      modelOverride: createJsonMockModel(mockRound),
      specText: SAMPLE_SPECS[0]!.specText,
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
      roundNumber: 1,
    });

    expect(result.roundNumber).toBe(1);
    expect(result.questions).toHaveLength(1);
    expect(result.questions[0]?.options.filter((o) => o.recommended)).toHaveLength(1);
  });

  it("runs generateProjectBlueprint and tweakProjectBlueprint end-to-end with zero validation errors", async () => {
    const supabaseSeed = createBlueprintFromPreset({
      projectName: "CareFlow Clinic",
      tagline: "Clinic scheduling portal",
      overview: "Outpatient clinic platform on Supabase",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    const generated = await generateProjectBlueprint({
      modelOverride: createJsonMockModel(supabaseSeed),
      specText: SAMPLE_SPECS[0]!.specText,
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
      clarificationAnswers: [],
    });

    expect(generated.validation.valid).toBe(true);
    expect(generated.bundle.projectSlug).toBe("careflow-clinic");

    const insforgeUpdated = createBlueprintFromPreset({
      projectName: "CareFlow Clinic",
      tagline: "Clinic scheduling portal",
      overview: "Outpatient clinic platform on InsForge",
      presetId: "nextjs-insforge",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    const tweaked = await tweakProjectBlueprint({
      modelOverride: createJsonMockModel(insforgeUpdated),
      currentBlueprint: generated.blueprint,
      tweakRequest: "Switch auth and database from Supabase to InsForge",
    });

    expect(tweaked.validation.valid).toBe(true);
    expect(tweaked.blueprint.stack.presetId).toBe("nextjs-insforge");
    const archFile = tweaked.bundle.files.find(
      (f) => f.path === "context/architecture.md",
    );
    expect(archFile?.content).toContain("InsForge");
    expect(archFile?.content).not.toContain("Supabase");
  });

  it("parses and preserves caller-supplied inspirationSources and resolves platform surface during generation", async () => {
    const parsed = parseInspirationSources(
      "- https://linear.app\n• https://stripe.com\nhttps://linear.app\nCalm high-contrast daylight mode",
    );
    expect(parsed).toEqual([
      "https://linear.app",
      "https://stripe.com",
      "Calm high-contrast daylight mode",
    ]);

    const seed = createBlueprintFromPreset({
      projectName: "Craft Tracker",
      tagline: "Precision desktop issue tracker",
      overview: "Tauri desktop tracker with Linear-inspired polish",
      presetId: "tauri-desktop",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
    });

    const generated = await generateProjectBlueprint({
      modelOverride: createJsonMockModel(seed),
      specText: "Desktop issue tracker built with Tauri and React.",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
      clarificationAnswers: [],
      inspirationSources: parsed,
    });

    expect(generated.validation.valid).toBe(true);
    expect(generated.blueprint.stack.surface).toBe("desktop");
    expect(generated.blueprint.ui?.inspirationSources).toContain(
      "https://linear.app",
    );
    const tokensFile = generated.bundle.files.find(
      (f) => f.path === "context/ui-tokens.md",
    );
    expect(tokensFile?.content).toContain("https://linear.app");
    expect(tokensFile?.content).toContain("Calm high-contrast daylight mode");
  });

  it("produces Gemini-compatible JSON schemas (zero numeric/boolean enums or unsupported uri formats) and supports VS Code target", () => {
    expect(AGENT_TARGETS.vscode.name).toBe("VS Code");
    expect(AGENT_TARGETS.vscode.primaryInstructionFile).toBe("AGENTS.md");

    function collectSchemaViolations(
      node: unknown,
      path = "$",
    ): string[] {
      if (!node || typeof node !== "object") return [];
      const violations: string[] = [];
      const record = node as Record<string, unknown>;

      if ("const" in record && typeof record.const !== "string") {
        violations.push(
          `${path}.const has non-string value ${JSON.stringify(record.const)}`,
        );
      }
      if (Array.isArray(record.enum)) {
        for (const val of record.enum) {
          if (typeof val !== "string") {
            violations.push(
              `${path}.enum contains non-string value ${JSON.stringify(val)}`,
            );
          }
        }
      }
      if (record.format === "uri") {
        violations.push(`${path}.format uses unsupported 'uri' format`);
      }

      for (const [key, child] of Object.entries(record)) {
        if (Array.isArray(child)) {
          child.forEach((item, idx) => {
            violations.push(
              ...collectSchemaViolations(item, `${path}.${key}[${idx}]`),
            );
          });
        } else if (child && typeof child === "object") {
          violations.push(
            ...collectSchemaViolations(child, `${path}.${key}`),
          );
        }
      }
      return violations;
    }

    const clarifyJsonSchema = zodSchema(clarificationRoundSchema).jsonSchema;
    const blueprintJsonSchema = zodSchema(projectBlueprintSchema).jsonSchema;

    expect(collectSchemaViolations(clarifyJsonSchema)).toEqual([]);
    expect(collectSchemaViolations(blueprintJsonSchema)).toEqual([]);
  });

  it("ranks live-discovered models per provider and detects retired-model availability errors", () => {
    const rankedGoogle = rankDiscoveredModels("google", [
      "models/text-embedding-004",
      "models/imagen-3.0-generate-002",
      "models/gemini-2.5-flash",
      "models/gemini-3.5-flash-lite",
      "models/gemini-3.8-flash",
      "models/gemini-3.5-pro",
    ]);
    expect(rankedGoogle[0]).toBe("gemini-3.8-flash");
    expect(rankedGoogle).not.toContain("text-embedding-004");
    expect(rankedGoogle).not.toContain("imagen-3.0-generate-002");

    const rankedOpenAi = rankDiscoveredModels("openai", [
      "gpt-4o-audio-preview",
      "gpt-4o-mini",
      "gpt-4.1-mini",
      "gpt-4.1",
    ]);
    expect(rankedOpenAi[0]).toBe("gpt-4.1-mini");
    expect(rankedOpenAi).not.toContain("gpt-4o-audio-preview");

    expect(
      isModelAvailabilityError(
        new Error(
          "This model models/gemini-2.5-flash is no longer available to new users.",
        ),
      ),
    ).toBe(true);
    expect(
      isModelAvailabilityError(
        new Error(
          "Failed after 3 attempts. Last error: This model is currently experiencing high demand. Spikes in demand are usually temporary.",
        ),
      ),
    ).toBe(true);
    expect(
      isModelAvailabilityError(new Error("401 Invalid API key")),
    ).toBe(false);
    expect(
      isModelAvailabilityError(new Error("429 RESOURCE_EXHAUSTED quota")),
    ).toBe(false);
    expect(
      isModelAvailabilityError(
        new Error("Failed to parse tool call arguments as JSON"),
      ),
    ).toBe(true);
  });

  it("sanitizes provider errors, converts timeouts cleanly, and redacts raw API keys", () => {
    const secret = "AIzaSySecretKey123456789";
    expect(
      sanitizeAiError(new Error(`401 Unauthorized for key ${secret}`), secret),
    ).not.toContain(secret);
    expect(
      sanitizeAiError(new Error("429 RESOURCE_EXHAUSTED quota exceeded")),
    ).toContain("rate limit");
    const abortMessage = sanitizeAiError(new Error("This operation was aborted"));
    expect(abortMessage).not.toContain("This operation was aborted");
    expect(abortMessage.toLowerCase()).toContain("timed out");
  });

  it("heals loose LLM outputs in normalizeClarificationRound and normalizeBlueprint", () => {
    const healedRound = normalizeClarificationRound(
      {
        summary: "  Clarify stack  ",
        questions: [
          {
            id: "db",
            topic: "Database",
            question: "Which database?",
            whyItMatters: "Stores records",
            options: [
              { id: "a", label: "Supabase", description: "Postgres", recommended: false },
              { id: "b", label: "InsForge", description: "AI-native", recommended: false },
            ],
          },
        ],
      },
      1,
    );
    expect(healedRound.questions[0]?.options.filter((o) => o.recommended)).toHaveLength(1);

    const seed = createBlueprintFromPreset({
      projectName: "Loose App",
      tagline: "Quick tracker",
      overview: "Tracks items",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });
    const healedBlueprint = normalizeBlueprint(
      {
        ...seed,
        project: {
          ...seed.project,
          slug: "Loose App With Spaces!",
        },
        workflowConfig: {
          ...seed.workflowConfig,
          companionSkills: [],
        },
      },
      { builderProfile: "first-time", agentTargets: ["t3-code"] },
    );
    expect(healedBlueprint.project.slug).toBe("loose-app-with-spaces");
    expect(
      healedBlueprint.workflowConfig.companionSkills.map((s) => s.id),
    ).toEqual(expect.arrayContaining(["graphify", "ponytail"]));
  });

  it("ranks Groq and OpenRouter free models and instantiates Groq, OpenRouter, and custom baseUrl models", () => {
    const groqRanked = rankDiscoveredModels("groq", [
      "whisper-large-v3",
      "llama-guard-3-8b",
      "openai/gpt-oss-120b",
      "llama-3.1-8b-instant",
      "qwen/qwen3-32b",
      "llama-3.3-70b-versatile",
      "meta-llama/llama-4-scout-17b-16e-instruct",
    ]);
    expect(groqRanked[0]).toBe("llama-3.3-70b-versatile");
    expect(groqRanked[1]).toBe("meta-llama/llama-4-scout-17b-16e-instruct");
    expect(groqRanked.indexOf("openai/gpt-oss-120b")).toBeGreaterThan(
      groqRanked.indexOf("meta-llama/llama-4-scout-17b-16e-instruct"),
    );
    expect(groqRanked).not.toContain("whisper-large-v3");
    expect(groqRanked).not.toContain("llama-guard-3-8b");

    const openRouterRanked = rankDiscoveredModels("openrouter", [
      "openai/gpt-4.1",
      "meta-llama/llama-3.3-70b-instruct:free",
      "openrouter/free",
      "google/gemma-3-27b-it:free",
    ]);
    expect(openRouterRanked[0]).toBe("openrouter/free");
    expect(openRouterRanked).toContain("meta-llama/llama-3.3-70b-instruct:free");
    expect(openRouterRanked).not.toContain("openai/gpt-4.1");

    const groqModel = createByokModel({
      provider: "groq",
      apiKey: "gsk_test_1234567890",
    });
    expect(groqModel.modelId).toBe("llama-3.3-70b-versatile");

    expect(
      isModelAvailabilityError(
        new Error(
          "Request too large for model `openai/gpt-oss-120b` on tokens per minute (TPM): Limit 8000, Requested 8228",
        ),
      ),
    ).toBe(true);
    expect(
      sanitizeAiError(
        new Error("Request too large for model on tokens per minute (TPM)"),
      ).toLowerCase(),
    ).toContain("token limit");

    const openRouterModel = createByokModel({
      provider: "openrouter",
      apiKey: "sk-or-v1-test_1234567890",
    });
    expect(openRouterModel.modelId).toBe("openrouter/free");

    const customGatewayModel = createByokModel({
      provider: "groq",
      apiKey: "sk-freellmapi-1234567890",
      model: "auto",
      baseUrl: "http://localhost:3001/v1",
    });
    expect(customGatewayModel.modelId).toBe("auto");
  });

  it("extracts and repairs messy LLM JSON across all providers (<think> blocks, fences, trailing commas, truncation) and heals partial blueprints", () => {
    const messyOutput = `<think>Let me think about the stack...</think>
Here is your JSON:
\`\`\`json
{
  "project": {
    "name": "Portfolio Hub",
    "tagline": "Creator portfolio with YouTube embeds",
    "overview": "Portfolio site with InsForge admin and CV export",
  },
  "stack": {
    "presetId": "insforge",
    "framework": "Next.js",
    "database": "InsForge PostgreSQL",
  },
}
\`\`\`
Hope this helps!`;

    const parsed = extractAndParseJson(messyOutput) as Record<string, unknown>;
    expect(parsed).toBeTruthy();

    const healed = normalizeBlueprint(parsed, {
      builderProfile: "first-time",
      agentTargets: ["vscode", "t3-code"],
    });
    expect(healed.stack.presetId).toBe("nextjs-insforge");
    expect(healed.project.slug).toBe("portfolio-hub");
    expect(healed.buildPlan.phases.length).toBeGreaterThan(0);
    expect(healed.architecture.systemBoundaries.length).toBeGreaterThan(0);

    // Also handles truncated JSON cleanly
    const truncated = `{"roundNumber": 1, "summary": "Quick setup", "questions": [{"id": "q1", "topic": "DB", "question": "Pick DB?", "whyItMatters": "Core store", "options": [{"id": "a", "label": "InsForge", "description": "Fast"}, {"id": "b", "label": "Supabase", "description": "PG"`;
    const parsedTruncated = extractAndParseJson(truncated);
    const healedRound = normalizeClarificationRound(parsedTruncated, 1);
    expect(healedRound.questions).toHaveLength(1);
    expect(healedRound.questions[0]?.options).toHaveLength(2);

    // Also handles unescaped inner quotes and mid-key/mid-colon truncation via jsonrepair
    const unescapedQuotesAndMidKey = `{
      // LLM comment
      "project": {
        "name": "LendLoop",
        "tagline": "Mark a lender as "Trusted Lender" cleanly",
        "overview": "Neighborhood board",
      },
      "stack": {
        "presetId": "custom",
        "database": "Convex",
        "auth": "Clerk",
        "deployment":`;
    const repairedComplex = extractAndParseJson(
      unescapedQuotesAndMidKey,
    ) as Record<string, unknown>;
    const healedComplex = normalizeBlueprint(repairedComplex);
    expect(healedComplex.project.name).toBe("LendLoop");
    expect(healedComplex.stack.database).toBe("Convex");

    // Groq json_validate_failed triggers failover
    expect(
      isModelAvailabilityError(
        new Error(
          "Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details.",
        ),
      ),
    ).toBe(true);
  });

  it("enforces LOCKED USER DECISIONS with rejected options after the spec and heals Graphify/Convex drift", () => {
    const built = buildGenerateBlueprintPrompt({
      specText: "Build LendLoop with Next.js, Clerk, Convex, and n8n.",
      builderProfile: "intermediate",
      agentTargets: ["vscode", "t3-code"],
      clarificationAnswers: [
        {
          questionId: "cron-strategy",
          topic: "Scheduled Jobs",
          question: "How should daily overdue reminders run?",
          selectedOptionLabel: "Database cron / scheduler",
          rejectedOptions: ["Vercel cron", "External cron service"],
        },
        {
          questionId: "n8n-override",
          topic: "Automation",
          question: "How should n8n run?",
          selectedOptionLabel: "Build automations in native backend functions",
          customAnswer: "Build automations in native backend functions",
          rejectedOptions: ["Docker self-hosted n8n", "n8n Cloud"],
          isCustomOverride: true,
        },
      ],
    });

    const specPos = built.prompt.indexOf("Project Specification:");
    const lockedPos = built.prompt.indexOf("LOCKED USER DECISIONS");
    expect(lockedPos).toBeGreaterThan(specPos);
    expect(built.prompt).toContain(
      "CHOSEN BY USER (MUST HONOR EVERYWHERE): Database cron / scheduler",
    );
    expect(built.prompt).toContain(
      "EXPLICITLY REJECTED BY USER (DO NOT USE): Vercel cron | External cron service",
    );
    expect(built.prompt).toContain("[USER CUSTOM OVERRIDE]");

    const drifted = normalizeBlueprint({
      project: {
        name: "LendLoop",
        tagline: "Borrow what you need.",
        overview: "Neighborhood tool board",
      },
      stack: {
        presetId: "custom",
        framework: "Next.js (App Router)",
        database: "Convex",
        auth: "Clerk",
      },
      buildPlan: {
        phases: [
          {
            id: "phase-1",
            title: "Bootstrap",
            goal: "Scaffold app",
            deliverables: ["Next.js app"],
            acceptanceChecks: [
              "Graphify index file exists in .graphify/ast-index.json",
            ],
            verificationGate: "pnpm typecheck && pnpm build",
          },
        ],
      },
      codeStandards: {
        testingRules: ["Unit tests using Jest with convex/testing"],
      },
    });

    expect(drifted.buildPlan.phases[0]?.acceptanceChecks[0]).toContain(
      "graphify-out/graph.json",
    );
    expect(drifted.buildPlan.phases[0]?.acceptanceChecks[0]).not.toContain(
      ".graphify/",
    );
    expect(drifted.codeStandards.testingRules[0]).toContain(
      "Vitest with convex-test",
    );
  });

  it("rejects mid-JSON truncated blueprints in generateProjectBlueprint so failover retries instead of silently serving generic defaults", async () => {
    const truncatedHalfBlueprint = {
      schemaVersion: "1.0",
      project: {
        name: "Big PRD App",
        tagline: "Complex platform",
        overview: "Large multi-phase app",
      },
      stack: {
        presetId: "nextjs-insforge",
        framework: "Next.js",
        database: "InsForge",
      },
      architecture: {
        summary: "Monolith",
        systemBoundaries: [
          { name: "API", responsibility: "Routes", ownsData: [], forbiddenDependencies: [] },
        ],
        dataModelEntities: [
          { name: "User", description: "Admin", keyFields: ["id"], ownershipRule: "Admin" },
        ],
      },
      // buildPlan, codeStandards, and workflowConfig truncated away!
    };

    await expect(
      generateProjectBlueprint({
        modelOverride: createJsonMockModel(truncatedHalfBlueprint),
        specText: "A large 18-section PRD with 4 phases and 10 entities.",
        builderProfile: "first-time",
        agentTargets: ["vscode"],
        clarificationAnswers: [],
      }),
    ).rejects.toThrow(/truncated/i);

    expect(
      isModelAvailabilityError(
        new Error(
          "Model output truncated before completing blueprint sections (incomplete JSON).",
        ),
      ),
    ).toBe(true);
  });
});
