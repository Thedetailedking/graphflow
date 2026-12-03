import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV1 } from "ai";
import { z } from "zod";

export const AI_PROVIDER_IDS = [
  "groq",
  "openrouter",
  "google",
  "openai",
  "anthropic",
] as const;
export const aiProviderIdSchema = z.enum(AI_PROVIDER_IDS);
export type AiProviderId = z.infer<typeof aiProviderIdSchema>;

export interface AiProviderConfig {
  id: AiProviderId;
  name: string;
  featuredForBeginners: boolean;
  defaultModel: string;
  keyPrefixHint: string;
  docsUrl: string;
  summary: string;
}

export const AI_PROVIDERS: Record<AiProviderId, AiProviderConfig> = {
  groq: {
    id: "groq",
    name: "Groq",
    featuredForBeginners: true,
    defaultModel: "llama-3.3-70b-versatile",
    keyPrefixHint: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    summary:
      "Free API key in 20 seconds (no credit card). Best for short-to-medium specs; very long PRDs may hit Groq's free token limit.",
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    featuredForBeginners: false,
    defaultModel: "anthropic/claude-sonnet-4",
    keyPrefixHint: "sk-or-v1-...",
    docsUrl: "https://openrouter.ai/keys",
    summary:
      "Paid balance routed to smart mid-tier models (Claude Sonnet 4 / GPT-4.1 / Gemini 2.5 Flash) for sharper questions and long PRDs.",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    featuredForBeginners: true,
    defaultModel: "gemini-2.5-flash",
    keyPrefixHint: "AIza...",
    docsUrl: "https://aistudio.google.com/apikey",
    summary:
      "Free API key via Google AI Studio (no credit card). 1M-token context window—best free option for long PRDs.",
  },
  openai: {
    id: "openai",
    name: "ChatGPT (OpenAI)",
    featuredForBeginners: false,
    defaultModel: "gpt-4.1",
    keyPrefixHint: "sk-...",
    docsUrl: "https://platform.openai.com/api-keys",
    summary:
      "Paid OpenAI API key. Uses full GPT-4.1 (not mini) for sharper discovery questions and reliable large-PRD blueprints.",
  },
  anthropic: {
    id: "anthropic",
    name: "Claude (Anthropic)",
    featuredForBeginners: false,
    defaultModel: "claude-sonnet-4-5",
    keyPrefixHint: "sk-ant-...",
    docsUrl: "https://console.anthropic.com/settings/keys",
    summary:
      "Paid Anthropic API key. Uses Claude Sonnet for top-tier architectural depth and nuanced discovery questions.",
  },
};

export const FALLBACK_MODELS_BY_PROVIDER: Record<
  AiProviderId,
  readonly string[]
> = {
  groq: [
    "llama-3.3-70b-versatile",
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "qwen/qwen3-32b",
    "llama-3.1-8b-instant",
  ],
  openrouter: [
    "anthropic/claude-sonnet-4",
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "openai/gpt-4o",
  ],
  google: [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-3-flash-preview",
  ],
  openai: ["gpt-4.1", "gpt-4o", "gpt-4.1-mini", "gpt-4o-mini"],
  anthropic: [
    "claude-sonnet-4-5",
    "claude-sonnet-4-20250514",
    "claude-3-7-sonnet-latest",
    "claude-3-5-haiku-latest",
  ],
};

export const AI_PROVIDER_LIST: readonly AiProviderConfig[] =
  AI_PROVIDER_IDS.map((id) => AI_PROVIDERS[id]);

export interface ByokCredentials {
  provider: AiProviderId;
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

export const customBaseUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^https?:\/\/.+/i.test(val),
    "Custom endpoint URL must start with http:// or https://",
  );

export const byokCredentialsSchema = z.object({
  provider: aiProviderIdSchema,
  apiKey: z.string().trim().min(8, "Please enter a valid API key."),
  model: z.string().trim().min(1).optional(),
  baseUrl: customBaseUrlSchema.optional(),
});

/**
 * Creates a stateless Vercel AI SDK model using the caller's BYOK API key.
 * Keys are never read from server environment variables, never stored, and never logged.
 */
export function createByokModel(credentials: ByokCredentials): LanguageModelV1 {
  const { provider, apiKey, model, baseUrl } =
    byokCredentialsSchema.parse(credentials);
  const resolvedModel = model ?? AI_PROVIDERS[provider].defaultModel;

  if (baseUrl) {
    // WHY: Custom OpenAI-compatible gateways (e.g. self-hosted FreeLLMAPI, Ollama, Cerebras)
    // do not universally support OpenAI's strict json_schema grammar mode. Using compatibility: "compatible"
    // + structuredOutputs: false uses standard JSON object mode + our self-healing Zod normalizers.
    const custom = createOpenAI({
      apiKey,
      baseURL: baseUrl.replace(/\/$/, ""),
      compatibility: "compatible",
    });
    return custom(resolvedModel, { structuredOutputs: false });
  }

  switch (provider) {
    case "groq": {
      const groq = createOpenAI({
        apiKey,
        baseURL: "https://api.groq.com/openai/v1",
        compatibility: "compatible",
      });
      return groq(resolvedModel, { structuredOutputs: false });
    }
    case "openrouter": {
      const openrouter = createOpenAI({
        apiKey,
        baseURL: "https://openrouter.ai/api/v1",
        compatibility: "compatible",
        headers: {
          "HTTP-Referer": "https://graphflow-lake.vercel.app",
          "X-Title": "GraphFlow",
        },
      });
      return openrouter(resolvedModel, { structuredOutputs: false });
    }
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey });
      // WHY: Disable Gemini's server-side OpenAPI responseSchema finite-state compiler.
      // structuredOutputs: false still enforces responseMimeType: "application/json" + AI SDK schema
      // instructions + Zod validation, avoiding 20-35s grammar compilation stalls and state-limit 400s.
      return google(resolvedModel, { structuredOutputs: false });
    }
    case "openai": {
      const openai = createOpenAI({ apiKey });
      return openai(resolvedModel);
    }
    case "anthropic": {
      const anthropic = createAnthropic({ apiKey });
      return anthropic(resolvedModel);
    }
  }
}

function parseVersionScore(id: string): number {
  // WHY: Strip parameter sizes (e.g. 120b, 70b, 235b), MoE expert counts (16e),
  // context-window suffixes (128k), and 8-digit release dates so huge parameter numbers
  // like "120b" in openai/gpt-oss-120b never outrank newer high-TPM models.
  const stripped = id
    .replace(/\b20\d{6}\b/g, "")
    .replace(/\b\d+(?:\.\d+)?[bkme]\b/gi, "");
  const match = stripped.match(/(\d+)(?:\.(\d+))?/);
  if (!match) return 0;
  const major = Math.min(20, Number(match[1] ?? 0));
  const minor = Math.min(9, Number(match[2] ?? 0));
  return major * 10 + minor;
}

/**
 * Filters and ranks live model IDs returned by a provider's `/models` API so
 * structured-output JSON calls automatically choose the newest fast, active
 * model enabled for the user's API key.
 */
export function rankDiscoveredModels(
  provider: AiProviderId,
  rawIds: readonly string[],
): string[] {
  const normalized = rawIds
    .map((id) => id.replace(/^models\//, "").trim())
    .filter(Boolean);

  const unique = Array.from(new Set(normalized));

  if (provider === "groq") {
    const excluded =
      /whisper|guard|tts|playai|orpheus|safeguard|prompt-guard|compound-beta|allam/i;
    return unique
      .filter((id) => !excluded.test(id))
      .sort((a, b) => {
        const score = (m: string) => {
          const lower = m.toLowerCase();
          // Prefer 70B flagship first (12K TPM, highest JSON reliability), then llama-4-scout (30K TPM auto-failover for huge PRDs)
          if (lower === "llama-3.3-70b-versatile") return 1000;
          if (lower.includes("llama-4-scout")) return 960;
          if (lower.includes("llama-4-maverick")) return 920;
          if (lower.includes("qwen3-32b") || lower.includes("qwen-qwq")) return 880;
          if (lower === "llama-3.1-8b-instant") return 840;
          // Demote low-TPM (8K TPM) gpt-oss models below high-TPM Llama/Qwen models
          if (lower.includes("gpt-oss")) return 300;
          let s = parseVersionScore(lower) * 10;
          if (lower.includes("70b")) s += 150;
          else if (lower.includes("32b") || lower.includes("27b")) s += 110;
          else if (lower.includes("instant") || lower.includes("versatile")) s += 80;
          if (lower.includes("llama")) s += 60;
          else if (lower.includes("qwen") || lower.includes("deepseek")) s += 40;
          return s;
        };
        return score(b) - score(a);
      });
  }

  if (provider === "openrouter") {
    const excluded =
      /embed|image|audio|tts|whisper|guard|moderation|vl-|vision-only|deepresearch|:free$|openrouter\/free|openrouter\/auto/i;
    const eligible = unique.filter(
      (id) =>
        /^(anthropic|openai|google)\//i.test(id) &&
        !excluded.test(id),
    );
    return eligible.sort((a, b) => {
      const score = (m: string) => {
        const lower = m.toLowerCase();
        // Prioritize smart, reasonably priced mid-tier flagship models (Sonnet / GPT-4.1 / Gemini Flash)
        // over weak mini/nano/haiku models and expensive slow opus/o1/o3 models.
        if (lower === "anthropic/claude-sonnet-4.5") return 1000;
        if (lower === "anthropic/claude-sonnet-4") return 980;
        if (lower === "openai/gpt-4.1") return 950;
        if (lower === "google/gemini-2.5-flash") return 910;
        if (lower.includes("claude-3.7-sonnet") || lower.includes("claude-3.5-sonnet")) return 880;
        if (lower === "openai/gpt-4o") return 850;
        if (lower === "google/gemini-2.5-pro") return 820;
        if (lower === "openai/gpt-4.1-mini") return 560;
        if (lower === "openai/gpt-4o-mini") return 520;
        if (/opus|o1|o3|thinking|preview|beta|extended|nano|haiku/i.test(lower)) return 200;
        return parseVersionScore(lower) * 10;
      };
      return score(b) - score(a);
    });
  }

  if (provider === "google") {
    const excluded =
      /embedding|imagen|veo|tts|audio|live|aqa|bison|robotics|computer-use|image-generation|image-preview|dialog|learnlm|gemma|nano/i;
    return unique
      .filter((id) => id.startsWith("gemini-") && !excluded.test(id))
      .sort((a, b) => {
        const score = (m: string) => {
          let s = parseVersionScore(m) * 10;
          if (m.includes("flash")) s += 100;
          else if (m.includes("pro")) s += 60;
          // Prefer full Flash over flash-lite for sharper questions, keeping lite as fast fallback
          if (!m.includes("lite")) s += 10;
          if (!/preview|exp/i.test(m)) s += 25;
          else if (/preview/i.test(m)) s += 5;
          return s;
        };
        return score(b) - score(a);
      });
  }

  if (provider === "openai") {
    const excluded =
      /audio|realtime|image|tts|whisper|transcribe|search|embedding|moderation|instruct|nano/i;
    return unique
      .filter(
        (id) => /^(gpt-5|gpt-4\.1|gpt-4o|o4-mini|o3-mini)/i.test(id) && !excluded.test(id),
      )
      .sort((a, b) => {
        const score = (m: string) => {
          const lower = m.toLowerCase();
          // Prefer smart, cost-effective full GPT-4.1 / GPT-4o over weaker mini models
          if (lower === "gpt-4.1") return 1000;
          if (lower === "gpt-4o") return 920;
          if (lower === "gpt-4.1-mini") return 760;
          if (lower === "gpt-4o-mini") return 700;
          let s = parseVersionScore(lower) * 10;
          if (!lower.includes("mini")) s += 120;
          if (!/-\d{4}-\d{2}-\d{2}$/.test(lower)) s += 15;
          return s;
        };
        return score(b) - score(a);
      });
  }

  // anthropic
  return unique
    .filter((id) => id.startsWith("claude-"))
    .sort((a, b) => {
      const score = (m: string) => {
        let s = parseVersionScore(m) * 10;
        if (m.includes("sonnet")) s += 100;
        else if (m.includes("haiku")) s += 70;
        else if (m.includes("opus")) s += 40;
        if (m.includes("latest")) s += 10;
        return s;
      };
      return score(b) - score(a);
    });
}

/**
 * Queries the provider's lightweight `/models` endpoint (0 tokens, 4s timeout)
 * to discover which models are currently active for this exact API key.
 * Returns [] silently on network failure so curated fallbacks still work.
 */
export async function discoverProviderModels(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
): Promise<string[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    if (baseUrl) {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id?: string }[] };
      return Array.from(
        new Set(
          (data.data ?? [])
            .map((m) => (m.id ?? "").trim())
            .filter(Boolean),
        ),
      );
    }

    if (provider === "groq") {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id?: string }[] };
      return rankDiscoveredModels(
        "groq",
        (data.data ?? []).map((m) => m.id ?? ""),
      );
    }

    if (provider === "openrouter") {
      const res = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) return [...FALLBACK_MODELS_BY_PROVIDER.openrouter];
      const data = (await res.json()) as { data?: { id?: string }[] };
      const ranked = rankDiscoveredModels(
        "openrouter",
        (data.data ?? []).map((m) => m.id ?? ""),
      );
      return ranked.length > 0
        ? ranked
        : [...FALLBACK_MODELS_BY_PROVIDER.openrouter];
    }

    if (provider === "google") {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
        { signal: controller.signal, cache: "no-store" },
      );
      if (!res.ok) return [];
      const data = (await res.json()) as {
        models?: {
          name?: string;
          supportedGenerationMethods?: string[];
        }[];
      };
      const eligible = (data.models ?? [])
        .filter(
          (m) =>
            m.name &&
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent"),
        )
        .map((m) => m.name!);
      return rankDiscoveredModels("google", eligible);
    }

    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id?: string }[] };
      return rankDiscoveredModels(
        "openai",
        (data.data ?? []).map((m) => m.id ?? ""),
      );
    }

    const res = await fetch("https://api.anthropic.com/v1/models", {
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { data?: { id?: string }[] };
    return rankDiscoveredModels(
      "anthropic",
      (data.data ?? []).map((m) => m.id ?? ""),
    );
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function extractErrorContext(error: unknown): {
  message: string;
  combinedLower: string;
  statusCode?: number;
} {
  const message =
    error instanceof Error ? error.message : String(error ?? "Unexpected AI provider error.");
  const rec =
    typeof error === "object" && error !== null
      ? (error as { statusCode?: unknown; responseBody?: unknown; data?: unknown })
      : {};
  const statusCode =
    typeof rec.statusCode === "number" ? rec.statusCode : undefined;
  const responseBody =
    typeof rec.responseBody === "string"
      ? rec.responseBody
      : rec.data !== undefined
        ? JSON.stringify(rec.data)
        : "";
  const combinedLower = `${message} ${responseBody} ${statusCode ?? ""}`.toLowerCase();
  return { message, combinedLower, statusCode };
}

/**
 * Returns true when an error means the requested model ID is retired,
 * unavailable to new users, unsupported, OR temporarily overloaded/503 —
 * safe to fail over immediately to the next active model for the same key.
 */
export function isModelAvailabilityError(error: unknown): boolean {
  const { combinedLower: message, statusCode } = extractErrorContext(error);

  // Never treat invalid API keys, OpenRouter privacy-policy blocks, or hard account quota exhaustion as model-switch errors
  if (
    statusCode === 401 ||
    message.includes("401") ||
    message.includes("api key") ||
    message.includes("invalid_api_key") ||
    message.includes("unauthorized") ||
    message.includes("data policy") ||
    message.includes("free model publication")
  ) {
    return false;
  }

  // Per-model request/TPM/context-length/rate limits are safe to fail over to another active model
  if (
    statusCode === 413 ||
    message.includes("request too large") ||
    message.includes("tokens per minute") ||
    message.includes("rate_limit_exceeded") ||
    message.includes("rate limit") ||
    message.includes("rate-limited") ||
    message.includes("413") ||
    message.includes("context_length_exceeded") ||
    message.includes("maximum context length") ||
    message.includes("prompt is too long") ||
    message.includes("reduce your message size")
  ) {
    return true;
  }

  if (
    message.includes("quota") ||
    message.includes("resource_exhausted")
  ) {
    return false;
  }

  if (
    statusCode === 404 ||
    statusCode === 408 ||
    statusCode === 500 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504
  ) {
    return true;
  }

  return (
    message.includes("provider returned error") ||
    message.includes("no endpoints found") ||
    message.includes("developer instruction") ||
    message.includes("system instruction") ||
    message.includes("upstream") ||
    message.includes("bad gateway") ||
    message.includes("no longer available") ||
    message.includes("not found") ||
    message.includes("model_not_found") ||
    message.includes("does not exist") ||
    message.includes("is not supported") ||
    message.includes("deprecated") ||
    message.includes("not available to new users") ||
    message.includes("high demand") ||
    message.includes("overloaded") ||
    message.includes("503") ||
    message.includes("502") ||
    message.includes("504") ||
    message.includes("500") ||
    message.includes("service unavailable") ||
    message.includes("temporarily unavailable") ||
    message.includes("no object generated") ||
    message.includes("could not parse") ||
    message.includes("failed to parse") ||
    message.includes("failed to generate json") ||
    message.includes("json_validate_failed") ||
    message.includes("failed_generation") ||
    message.includes("could not be parsed as valid json") ||
    message.includes("truncated") ||
    message.includes("incomplete json") ||
    message.includes("unexpected end of json") ||
    message.includes("unexpected token") ||
    message.includes("tool call") ||
    message.includes("tool_use_failed") ||
    message.includes("did not match schema") ||
    message.includes("fetch failed") ||
    message.includes("econnreset") ||
    message.includes("network") ||
    message.includes("abort") ||
    message.includes("timed out") ||
    message.includes("timeout")
  );
}

export interface AutoModelFallbackOptions {
  firstAttemptTimeoutMs?: number;
  attemptTimeoutMs?: number;
  maxTotalBudgetMs?: number;
  minRemainingForRetryMs?: number;
  maxCandidates?: number;
}

/**
 * Executes an AI SDK call with automatic live model discovery, per-attempt
 * timeout protection within a strict total budget, and failover across active
 * models so a slow/overloaded model never leaks raw AbortErrors or triggers 504s.
 */
export async function runWithAutoModelFallback<T>(
  credentials: ByokCredentials,
  executor: (
    model: LanguageModelV1,
    modelId: string,
    abortSignal: AbortSignal,
  ) => Promise<T>,
  options?: AutoModelFallbackOptions,
): Promise<T> {
  const startedAt = Date.now();
  const parsed = byokCredentialsSchema.parse(credentials);
  const discovered = await discoverProviderModels(
    parsed.provider,
    parsed.apiKey,
    parsed.baseUrl,
  );

  const maxCandidates = options?.maxCandidates ?? 6;
  const maxTotalBudgetMs = options?.maxTotalBudgetMs ?? 115_000;
  const minRemainingForRetryMs = options?.minRemainingForRetryMs ?? 15_000;
  const firstAttemptTimeoutMs =
    options?.firstAttemptTimeoutMs ?? options?.attemptTimeoutMs ?? 45_000;
  const fallbackAttemptTimeoutMs = options?.attemptTimeoutMs ?? 30_000;

  // WHY: When the provider's live `/models` endpoint returned active models for this key,
  // trust that list instead of appending hardcoded fallback IDs (which can be retired or
  // restricted on the user's project and throw misleading 404 model_not_found errors).
  const fallbackList =
    discovered.length > 0
      ? []
      : parsed.baseUrl
        ? ["auto", ...FALLBACK_MODELS_BY_PROVIDER[parsed.provider]]
        : FALLBACK_MODELS_BY_PROVIDER[parsed.provider];

  const orderedCandidates = Array.from(
    new Set(
      [
        ...(parsed.model ? [parsed.model] : []),
        ...discovered,
        ...fallbackList,
      ].filter(Boolean),
    ),
  ).slice(0, maxCandidates);

  let lastError: unknown;

  for (let i = 0; i < orderedCandidates.length; i += 1) {
    const remainingBudgetMs = maxTotalBudgetMs - (Date.now() - startedAt);
    // WHY: Never launch a paid retry when insufficient time remains to complete
    // a full response—otherwise the retry aborts mid-generation and wastes credits.
    if (i > 0 && remainingBudgetMs < minRemainingForRetryMs) {
      break;
    }

    const candidateId = orderedCandidates[i]!;
    const model = createByokModel({
      ...parsed,
      model: candidateId,
    });

    const desiredTimeoutMs =
      i === 0 ? firstAttemptTimeoutMs : fallbackAttemptTimeoutMs;
    const thisTimeoutMs = Math.max(
      4_000,
      Math.min(desiredTimeoutMs, Math.max(4_000, remainingBudgetMs)),
    );

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, thisTimeoutMs);

    try {
      return await executor(model, candidateId, controller.signal);
    } catch (error) {
      const normalizedError = timedOut
        ? new Error(
            `AI model "${candidateId}" timed out after ${Math.round(thisTimeoutMs / 1000)}s.`,
          )
        : error;
      lastError = normalizedError;
      if (
        !isModelAvailabilityError(normalizedError) ||
        i === orderedCandidates.length - 1
      ) {
        throw normalizedError;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError ?? new Error("No active model was available for this API key.");
}

/**
 * Converts raw provider SDK errors into safe, user-friendly messages without
 * ever leaking API keys or sensitive headers.
 */
export function sanitizeAiError(error: unknown, rawApiKey?: string): string {
  const ctx = extractErrorContext(error);
  let message = ctx.message || "Unexpected AI provider error.";

  if (rawApiKey && rawApiKey.length >= 6) {
    message = message.split(rawApiKey).join("[REDACTED]");
  }

  const lower = ctx.combinedLower;
  if (
    ctx.statusCode === 401 ||
    lower.includes("401") ||
    lower.includes("api key") ||
    lower.includes("invalid_api_key") ||
    lower.includes("unauthorized") ||
    lower.includes("authentication")
  ) {
    return "Your API key was rejected by the provider. Please double-check that you pasted the full key and that it is active.";
  }

  if (
    lower.includes("data policy") ||
    lower.includes("free model publication")
  ) {
    return "OpenRouter requires enabling 'Free model publication' for free models. Open openrouter.ai/settings/privacy, turn on that toggle once, and try again.";
  }

  if (
    ctx.statusCode === 402 ||
    lower.includes("more credits") ||
    lower.includes("insufficient credits")
  ) {
    return "This provider account has insufficient credits for the selected model. Use a free-tier model or switch to Google Gemini / Groq.";
  }

  if (
    ctx.statusCode === 413 ||
    lower.includes("request too large") ||
    lower.includes("tokens per minute") ||
    lower.includes("413") ||
    lower.includes("context_length_exceeded") ||
    lower.includes("maximum context length") ||
    lower.includes("prompt is too long") ||
    lower.includes("reduce your message size")
  ) {
    return "This project specification exceeded the selected model's per-request token limit. Switch to Google Gemini (free, 1M token window) or OpenRouter for very large documents.";
  }

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("rate-limited") ||
    lower.includes("resource_exhausted")
  ) {
    return "Your API provider rate limit or free-tier quota was reached. Wait a minute and try again, or switch providers.";
  }

  if (
    lower.includes("provider returned error") ||
    lower.includes("no endpoints found")
  ) {
    return "The provider's free upstream models are temporarily busy or returned an error. Tap Continue again in a few seconds—or check openrouter.ai/settings/privacy (Free model publication) or switch to Google Gemini.";
  }

  if (
    lower.includes("abort") ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  ) {
    return "The AI provider took too long to respond and the request timed out. Please tap Continue again—or switch to another model/provider.";
  }

  if (
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("503") ||
    lower.includes("service unavailable")
  ) {
    return "The AI provider is experiencing a brief traffic spike across its models. Tap Continue again in a few seconds—or switch to another provider.";
  }

  if (
    lower.includes("no object generated") ||
    lower.includes("did not match schema") ||
    lower.includes("could not parse") ||
    lower.includes("failed to parse") ||
    lower.includes("failed to generate json") ||
    lower.includes("json_validate_failed") ||
    lower.includes("failed_generation") ||
    lower.includes("could not be parsed as valid json") ||
    lower.includes("truncated") ||
    lower.includes("incomplete json") ||
    lower.includes("unexpected end of json") ||
    lower.includes("tool call") ||
    lower.includes("tool_use_failed")
  ) {
    return "The AI model returned an incomplete JSON response. Please tap Generate / Continue again so we can retry cleanly.";
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("network")
  ) {
    return "Could not reach the AI provider over the network. Please check your connection and try again.";
  }

  if (lower.includes("model") && lower.includes("not found")) {
    return "The selected model is not available for this API key. Try the default model for your provider.";
  }

  return message.length > 260 ? `${message.slice(0, 260)}...` : message;
}
