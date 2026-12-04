import { zodSchema } from "ai";
import { MockLanguageModelV1 } from "ai/test";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  AI_PROVIDER_IDS,
  GROQ_SPEC_BUDGET,
  analyzeSpecification,
  buildGenerateBlueprintPrompt,
  buildGroqCondensePrompt,
  createByokModel,
  estimateSpecBudget,
  extractAndParseJson,
  generateProjectBlueprint,
  isModelAvailabilityError,
  normalizeAiProviderId,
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

  it("ranks live-discovered models for OpenAI and Claude and detects availability errors", () => {
    expect(AI_PROVIDER_IDS).toEqual(["groq", "openai", "anthropic"]);
    expect(normalizeAiProviderId("google")).toBe("groq");
    expect(normalizeAiProviderId("openrouter")).toBe("groq");
    expect(normalizeAiProviderId("openai")).toBe("openai");
    expect(normalizeAiProviderId("anthropic")).toBe("anthropic");

    const rankedOpenAi = rankDiscoveredModels("openai", [
      "gpt-4o-audio-preview",
      "gpt-4o-mini",
      "gpt-4.1-mini",
      "gpt-4.1",
      "o3-mini",
    ]);
    expect(rankedOpenAi[0]).toBe("gpt-4.1");
    expect(rankedOpenAi).not.toContain("gpt-4o-audio-preview");
    expect(rankedOpenAi).not.toContain("o3-mini");

    const rankedAnthropic = rankDiscoveredModels("anthropic", [
      "claude-3-5-haiku-latest",
      "claude-3-7-sonnet-20250219",
      "claude-sonnet-4-20250514",
      "claude-sonnet-4-5-20250929",
    ]);
    expect(rankedAnthropic[0]).toBe("claude-sonnet-4-5-20250929");
    expect(rankedAnthropic[1]).toBe("claude-sonnet-4-20250514");

    expect(
      isModelAvailabilityError(
        new Error("This model is no longer available to new users."),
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
      isModelAvailabilityError(
        Object.assign(new Error("overloaded_error"), { statusCode: 529 }),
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
    expect(
      isModelAvailabilityError(new Error("Provider returned error")),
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

    // Round 1 cross-question neutrality guard: Q1 keeps concrete backends, Q2/Q3 neutralize leaked Q1 vendors
    const neutralizedRound1 = normalizeClarificationRound(
      {
        summary: "Pick your stack",
        questions: [
          {
            id: "backend",
            topic: "Backend & Database",
            question: "Which backend platform should power your app?",
            whyItMatters: "Stores content and users.",
            options: [
              { id: "supa", label: "Supabase", description: "Postgres + auth", recommended: true },
              { id: "ins", label: "InsForge", description: "AI-native backend", recommended: false },
            ],
          },
          {
            id: "storage",
            topic: "Media & File Storage",
            question: "Where should uploaded files live?",
            whyItMatters: "Keeps CVs and images safe.",
            options: [
              { id: "s1", label: "Supabase Storage", description: "Built into Supabase", recommended: true },
              { id: "s2", label: "Cloudflare R2", description: "Zero-egress object storage", recommended: false },
            ],
          },
          {
            id: "auth",
            topic: "Admin Login",
            question: "How should the admin sign in?",
            whyItMatters: "Protects your dashboard.",
            options: [
              { id: "a1", label: "Supabase email and password", description: "Standard login", recommended: true },
              { id: "a2", label: "Magic link", description: "Passwordless email sign-in", recommended: false },
            ],
          },
        ],
      },
      1,
    );
    expect(neutralizedRound1.questions[0]?.options[0]?.label).toBe("Supabase");
    expect(neutralizedRound1.questions[1]?.options[0]?.label).toBe("Built-in backend storage");
    expect(neutralizedRound1.questions[1]?.options[1]?.label).toBe("Cloudflare R2");
    expect(neutralizedRound1.questions[2]?.options[0]?.label).toBe("Email and password");
    expect(JSON.stringify(neutralizedRound1.questions.slice(1))).not.toMatch(/supabase/i);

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

  it("ranks Groq models, instantiates Groq/OpenAI/Claude/custom models, and estimates Groq spec budget", () => {
    const groqRanked = rankDiscoveredModels("groq", [
      "whisper-large-v3",
      "llama-guard-3-8b",
      "openai/gpt-oss-120b",
      "llama-3.1-8b-instant",
      "qwen/qwen3-32b",
      "llama-3.3-70b-versatile",
      "moonshotai/kimi-k2-instruct",
    ]);
    expect(groqRanked[0]).toBe("llama-3.3-70b-versatile");
    expect(groqRanked[1]).toBe("moonshotai/kimi-k2-instruct");
    expect(groqRanked[2]).toBe("llama-3.1-8b-instant");
    expect(groqRanked).toContain("openai/gpt-oss-120b");
    expect(groqRanked).not.toContain("qwen/qwen3-32b");
    expect(groqRanked).not.toContain("whisper-large-v3");
    expect(groqRanked).not.toContain("llama-guard-3-8b");

    const groqModel = createByokModel({
      provider: "groq",
      apiKey: "gsk_test_1234567890",
    });
    expect(groqModel.modelId).toBe("llama-3.3-70b-versatile");

    const openaiModel = createByokModel({
      provider: "openai",
      apiKey: "sk-test_1234567890",
    });
    expect(openaiModel.modelId).toBe("gpt-4.1");

    const claudeModel = createByokModel({
      provider: "anthropic",
      apiKey: "sk-ant-test_1234567890",
    });
    expect(claudeModel.modelId).toBe("claude-sonnet-4-5");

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

    const customGatewayModel = createByokModel({
      provider: "groq",
      apiKey: "sk-freellmapi-1234567890",
      model: "auto",
      baseUrl: "http://localhost:3001/v1",
    });
    expect(customGatewayModel.modelId).toBe("auto");

    const shortSpec = estimateSpecBudget("word ".repeat(500));
    expect(shortSpec.words).toBe(500);
    expect(shortSpec.exceedsGroqRecommended).toBe(false);

    const longSpec = estimateSpecBudget(
      "word ".repeat(GROQ_SPEC_BUDGET.warningMaxWords + 100),
    );
    expect(longSpec.exceedsGroqRecommended).toBe(true);
    expect(buildGroqCondensePrompt()).toContain("2,200");
  });

  it("automatically continues and stitches a truncated blueprint JSON response instead of failing", async () => {
    const fullBlueprint = createBlueprintFromPreset({
      projectName: "StitchFlow",
      tagline: "Automated blueprint stitching",
      overview: "Verifies length-truncated JSON continuation.",
      presetId: "nextjs-supabase",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
    });
    const fullJson = JSON.stringify(fullBlueprint);
    const splitPoint = fullJson.indexOf('"buildPlan"');
    const firstHalf = fullJson.slice(0, splitPoint);
    const secondHalf = fullJson.slice(splitPoint);

    let calls = 0;
    const truncatedModel = new MockLanguageModelV1({
      defaultObjectGenerationMode: "json",
      doGenerate: async () => {
        calls += 1;
        if (calls === 1) {
          return {
            rawCall: { rawPrompt: null, rawSettings: {} },
            finishReason: "length",
            usage: { promptTokens: 100, completionTokens: 8192 },
            text: firstHalf,
          };
        }
        return {
          rawCall: { rawPrompt: null, rawSettings: {} },
          finishReason: "stop",
          usage: { promptTokens: 200, completionTokens: 1200 },
          text: secondHalf,
        };
      },
    });

    const result = await generateProjectBlueprint({
      modelOverride: truncatedModel,
      specText: "Build StitchFlow, a Next.js + Supabase workflow manager.",
      builderProfile: "intermediate",
      agentTargets: ["t3-code"],
      clarificationAnswers: [],
    });

    expect(calls).toBe(2);
    expect(result.blueprint.project.name).toBe("StitchFlow");
    expect(result.blueprint.buildPlan.phases.length).toBeGreaterThan(0);
    expect(result.validation.valid).toBe(true);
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

  it("archives verbatim spec + locked decisions into context/source-spec.md with secret redaction, selective pointers, and zero false-positive vendor conflicts", async () => {
    const seed = createBlueprintFromPreset({
      projectName: "Brand Platform",
      tagline: "Portfolio and publishing platform",
      overview: "Next.js + InsForge platform.",
      presetId: "nextjs-insforge",
      builderProfile: "first-time",
      agentTargets: ["t3-code", "antigravity"],
    });

    const rawSpec = [
      "# PRD",
      "Mentorship price: ₦100,000 per person.",
      "Initially considered Supabase vs InsForge.",
      "Accidental key gsk_1234567890abcdefghijklmnop should be redacted.",
    ].join("\n");

    const generated = await generateProjectBlueprint({
      modelOverride: createJsonMockModel(seed),
      specText: rawSpec,
      builderProfile: "first-time",
      agentTargets: ["t3-code", "antigravity"],
      clarificationAnswers: [
        {
          questionId: "q1",
          topic: "Backend",
          question: "Which backend?",
          selectedOptionLabel: "InsForge",
          rejectedOptions: ["Supabase"],
        },
      ],
    });

    expect(generated.validation.valid).toBe(true);
    const sourceSpec = generated.bundle.files.find(
      (f) => f.path === "context/source-spec.md",
    );
    expect(sourceSpec).toBeDefined();
    expect(sourceSpec?.content).toContain("₦100,000 per person");
    expect(sourceSpec?.content).toContain("**Chosen:** InsForge");
    expect(sourceSpec?.content).toContain("Supabase");
    expect(sourceSpec?.content).not.toContain("gsk_1234567890abcdefghijklmnop");
    expect(sourceSpec?.content).toContain("<REDACTED_SECRET>");

    const agentsMd = generated.bundle.files.find((f) => f.path === "AGENTS.md");
    const architectSkill = generated.bundle.files.find(
      (f) => f.path === ".agents/skills/architect/SKILL.md",
    );
    const reviewSkill = generated.bundle.files.find(
      (f) => f.path === ".agents/skills/review/SKILL.md",
    );
    expect(agentsMd?.content).toContain("context/source-spec.md");
    expect(agentsMd?.content).toContain("Do **not** load `context/source-spec.md` on routine isolated edits");
    expect(architectSkill?.content).toContain("context/source-spec.md");
    expect(reviewSkill?.content).toContain("context/source-spec.md");
  });

  it("heals hallucinated SDKs, legacy next/head, undeclared test:* phase gates, and resolves go-api cleanly across presets", async () => {
    const dirtyInsForge = createBlueprintFromPreset({
      projectName: "InsForge App",
      tagline: "Modern web app",
      overview: "App on InsForge.",
      presetId: "nextjs-insforge",
      builderProfile: "experienced",
      agentTargets: ["vscode"],
    });

    const llmOutput = {
      ...dirtyInsForge,
      stack: {
        ...dirtyInsForge.stack,
        packages: [
          { name: "@insforge/db", purpose: "DB client", officialDocsUrl: "https://insforge.com/docs/db" },
          { name: "@insforge/cli", purpose: "CLI", officialDocsUrl: "https://insforge.com/docs/cli" },
          { name: "resend", purpose: "Email", officialDocsUrl: "https://resend.com/docs" },
        ],
      },
      buildPlan: {
        phases: [
          {
            id: "phase-1",
            title: "Core",
            dependsOn: [],
            goal: "Setup",
            deliverables: ["Inject analytics via next/head", "Wire @insforge/db client"],
            acceptanceChecks: ["App renders"],
            verificationGate: "Run npm run test:e2e and npm run build",
          },
          {
            id: "phase-2",
            title: "Launch",
            dependsOn: ["phase-1"],
            goal: "Polish",
            deliverables: ["Verify flows"],
            acceptanceChecks: ["Checks pass"],
            verificationGate: "Manual QA checklist completed and signed off",
          },
        ],
      },
    };

    const generated = await generateProjectBlueprint({
      modelOverride: createJsonMockModel(llmOutput),
      specText: "Modern Next.js + InsForge platform with Resend email.",
      builderProfile: "experienced",
      agentTargets: ["vscode"],
      clarificationAnswers: [],
    });

    expect(generated.validation.valid).toBe(true);
    const pkgNames = generated.blueprint.stack.packages.map((p) => p.name);
    expect(pkgNames).toContain("@insforge/sdk");
    expect(pkgNames).toContain("zod");
    expect(pkgNames).toContain("resend");
    expect(pkgNames).not.toContain("@insforge/db");
    expect(pkgNames).not.toContain("@insforge/cli");

    const buildPlanMd = generated.bundle.files.find(
      (f) => f.path === "context/build-plan.md",
    );
    expect(buildPlanMd?.content).not.toContain("next/head");
    expect(buildPlanMd?.content).not.toContain("@insforge/db");
    expect(buildPlanMd?.content).not.toContain("test:e2e");
    expect(generated.blueprint.buildPlan.phases[0]?.verificationGate).toContain("pnpm test");
    expect(generated.blueprint.buildPlan.phases[1]?.verificationGate).toContain("pnpm test");

    // Verify go-api preset resolution no longer falls back to custom/TypeScript
    const goBlueprint = normalizeBlueprint({
      project: { name: "Order Service", tagline: "Go HTTP API", overview: "Fast Go API" },
      stack: { language: "Go 1.23", framework: "Chi router", database: "PostgreSQL pgx" },
    });
    expect(goBlueprint.stack.presetId).toBe("go-api");
    expect(goBlueprint.stack.surface).toBe("api");
    expect(goBlueprint.stack.hasUi).toBe(false);
  });

  it("preserves sourceContext, appends appliedTweaks, and keeps builderProfile/agentTargets during Quick Tweaks", async () => {
    const seed = createBlueprintFromPreset({
      projectName: "ShopSync",
      tagline: "Inventory sync",
      overview: "Web app for inventory.",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code", "antigravity"],
      inspirationSources: ["https://linear.app"],
    });

    const initial = await generateProjectBlueprint({
      modelOverride: createJsonMockModel(seed),
      specText: "Inventory sync app with barcode scanning and low-stock alerts.",
      builderProfile: "first-time",
      agentTargets: ["t3-code", "antigravity"],
      clarificationAnswers: [],
      inspirationSources: ["https://linear.app"],
    });

    // Simulate a smaller LLM omitting agentTargets & builderProfile during tweak
    const { agentTargets: _a, builderProfile: _b, sourceContext: _s, ...partialTweakJson } =
      initial.blueprint;
    void _a;
    void _b;
    void _s;

    const tweaked = await tweakProjectBlueprint({
      modelOverride: createJsonMockModel(partialTweakJson),
      currentBlueprint: initial.blueprint,
      tweakRequest: "Add Stripe subscription billing for Pro shops.",
    });

    expect(tweaked.validation.valid).toBe(true);
    expect(tweaked.blueprint.builderProfile).toBe("first-time");
    expect(tweaked.blueprint.agentTargets).toEqual(["t3-code", "antigravity"]);
    expect(tweaked.blueprint.ui?.inspirationSources).toContain("https://linear.app");
    expect(tweaked.blueprint.sourceContext?.rawSpecText).toContain("barcode scanning");
    expect(tweaked.blueprint.sourceContext?.appliedTweaks).toHaveLength(1);
    expect(tweaked.blueprint.sourceContext?.appliedTweaks[0]?.instruction).toContain(
      "Stripe subscription billing",
    );

    const sourceSpec = tweaked.bundle.files.find(
      (f) => f.path === "context/source-spec.md",
    );
    expect(sourceSpec?.content).toContain("Subsequent User Refinements");
    expect(sourceSpec?.content).toContain("Stripe subscription billing");
  });
});
