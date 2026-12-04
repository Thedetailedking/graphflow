import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV1 } from "ai";
import { z } from "zod";

export const AI_PROVIDER_IDS = ["groq", "openai", "anthropic"] as const;
export const aiProviderIdSchema = z.enum(AI_PROVIDER_IDS);
export type AiProviderId = z.infer<typeof aiProviderIdSchema>;

export function normalizeAiProviderId(value: unknown): AiProviderId {
  const parsed = aiProviderIdSchema.safeParse(value);
  return parsed.success ? parsed.data : "groq";
}

/**
 * Reverse-engineered free-tier spec budget for Groq (`llama-3.3-70b-versatile`, 12K TPM).
 * Fixed Generate Blueprint prompt + JSON contract + Q&A (~2,750 tokens) +
 * full Blueprint JSON output (~4,500–5,500 tokens) leaves ~3,500–4,000 tokens
 * (~2,200–2,500 words) of safe headroom for the user's spec document.
 * Paid providers (OpenAI GPT-4.1 & Claude Sonnet) have 200K–1M windows and are unaffected.
 */
export const GROQ_SPEC_BUDGET = {
  recommendedMaxWords: 2200,
  warningMaxWords: 2500,
  recommendedMaxTokens: 3000,
  warningMaxTokens: 3300,
  freeTierTpm: 12000,
  tokensPerWord: 1.35,
} as const;

export interface SpecBudgetEstimate {
  words: number;
  estimatedTokens: number;
  exceedsGroqRecommended: boolean;
}

export function estimateSpecBudget(specText: string): SpecBudgetEstimate {
  const trimmed = specText.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const estimatedTokens = Math.ceil(words * GROQ_SPEC_BUDGET.tokensPerWord);
  return {
    words,
    estimatedTokens,
    exceedsGroqRecommended:
      words > GROQ_SPEC_BUDGET.warningMaxWords ||
      estimatedTokens > GROQ_SPEC_BUDGET.warningMaxTokens,
  };
}

export function buildGroqCondensePrompt(): string {
  return [
    `Please condense my project specification so it stays under ${GROQ_SPEC_BUDGET.recommendedMaxWords.toLocaleString()} words (hard cap ${GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words / ~${GROQ_SPEC_BUDGET.recommendedMaxTokens.toLocaleString()} tokens) while preserving 100% of the important details:`,
    "- Keep every user role & permission, core workflow, concrete business rule/limit/status enum, data entity, external integration, stack choice, and numbered build phase.",
    "- Replace repetitive prose and long marketing paragraphs with crisp, high-signal bullet points.",
    "- Do not drop edge cases, security/access rules, or MVP in-scope / non-goal boundaries.",
  ].join("\n");
}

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
    name: "Groq (Free)",
    featuredForBeginners: true,
    defaultModel: "llama-3.3-70b-versatile",
    keyPrefixHint: "gsk_...",
    docsUrl: "https://console.groq.com/keys",
    summary:
      "Free API key in 20 seconds (no credit card). Best for specs up to ~2,500 words (~3,300 tokens) due to Groq's free 12K TPM limit.",
  },
  openai: {
    id: "openai",
    name: "ChatGPT (OpenAI)",
    featuredForBeginners: false,
    defaultModel: "gpt-4.1",
    keyPrefixHint: "sk-...",
    docsUrl: "https://platform.openai.com/api-keys",
    summary:
      "Paid OpenAI API key (1M-token window). Uses full GPT-4.1 for sharper discovery questions and large, detailed PRDs with no tight word cap.",
  },
  anthropic: {
    id: "anthropic",
    name: "Claude (Anthropic)",
    featuredForBeginners: false,
    defaultModel: "claude-sonnet-4-5",
    keyPrefixHint: "sk-ant-...",
    docsUrl: "https://console.anthropic.com/settings/keys",
    summary:
      "Paid Anthropic API key (200K-token window). Uses Claude Sonnet for top-tier architectural depth and large PRDs with no tight word cap.",
  },
};

export const FALLBACK_MODELS_BY_PROVIDER: Record<
  AiProviderId,
  readonly string[]
> = {
  groq: [
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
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
    // WHY: Exclude audio/safety/compound models and Qwen thinking models (which burn
    // hidden <think> tokens). Keep Groq's active production models ranked with
    // llama-3.3-70b-versatile first, followed by Kimi/Llama-8b and gpt-oss as last-resort fallbacks.
    const excluded =
      /whisper|guard|tts|playai|orpheus|safeguard|prompt-guard|compound-beta|allam|qwen3|qwq/i;
    return unique
      .filter((id) => !excluded.test(id))
      .sort((a, b) => {
        const score = (m: string) => {
          const lower = m.toLowerCase();
          if (lower === "llama-3.3-70b-versatile") return 1000;
          if (lower.includes("llama-4-scout")) return 960;
          if (lower.includes("llama-4-maverick")) return 920;
          if (lower.includes("kimi-k2")) return 900;
          if (lower === "llama-3.1-8b-instant") return 860;
          if (lower.includes("gpt-oss-120b")) return 700;
          if (lower.includes("gpt-oss-20b")) return 650;
          if (lower.includes("gpt-oss")) return 600;
          let s = parseVersionScore(lower) * 10;
          if (lower.includes("70b")) s += 150;
          else if (lower.includes("32b") || lower.includes("27b")) s += 110;
          else if (lower.includes("instant") || lower.includes("versatile")) s += 80;
          if (lower.includes("llama")) s += 60;
          return s;
        };
        return score(b) - score(a);
      });
  }

  if (provider === "openai") {
    // WHY: Exclude reasoning-only/realtime/audio/codex/nano variants so auto-discovery
    // always selects fast, temperature-compatible flagship chat models (GPT-4.1 / GPT-4o).
    const excluded =
      /audio|realtime|image|tts|whisper|transcribe|search|embedding|moderation|instruct|nano|codex|chat-latest/i;
    return unique
      .filter(
        (id) => /^(gpt-4\.1|gpt-4o)/i.test(id) && !excluded.test(id),
      )
      .sort((a, b) => {
        const score = (m: string) => {
          const lower = m.toLowerCase();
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
        const lower = m.toLowerCase();
        // Prefer latest Claude Sonnet models first (fast, deep, high JSON reliability)
        if (lower.startsWith("claude-sonnet-4-6")) return 1050;
        if (lower.startsWith("claude-sonnet-4-5")) return 1000;
        if (lower.startsWith("claude-sonnet-4")) return 960;
        if (lower.includes("3-7-sonnet")) return 900;
        if (lower.includes("3-5-sonnet")) return 860;
        let s = parseVersionScore(lower) * 10;
        if (lower.includes("sonnet")) s += 100;
        else if (lower.includes("haiku")) s += 70;
        else if (lower.includes("opus")) s += 40;
        if (lower.includes("latest")) s += 10;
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
    statusCode === 504 ||
    statusCode === 529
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

function isModelNotFoundError(error: unknown): boolean {
  const { combinedLower, statusCode } = extractErrorContext(error);
  return (
    statusCode === 404 ||
    combinedLower.includes("model_not_found") ||
    combinedLower.includes("does not exist") ||
    combinedLower.includes("do not have access") ||
    (combinedLower.includes("model") && combinedLower.includes("not found"))
  );
}

function extractTemporaryRateLimitDelayMs(error: unknown): number | null {
  const { combinedLower, statusCode } = extractErrorContext(error);
  const isRateLimit =
    statusCode === 429 ||
    combinedLower.includes("rate_limit_exceeded") ||
    combinedLower.includes("rate limit reached") ||
    combinedLower.includes("tokens per minute");
  if (!isRateLimit) return null;

  // Groq/OpenAI 429 bodies often include "Please try again in 4.2s" or "in 650ms"
  const secMatch = combinedLower.match(/try again in\s+(\d+(?:\.\d+)?)\s*s\b/);
  if (secMatch) {
    const ms = Math.ceil(Number(secMatch[1]) * 1000) + 500;
    return Math.max(2_000, Math.min(12_000, ms));
  }
  const msMatch = combinedLower.match(/try again in\s+(\d+)\s*ms\b/);
  if (msMatch) {
    return Math.max(1_500, Math.min(12_000, Number(msMatch[1]) + 500));
  }
  return 5_000;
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
 * timeout protection within a strict total budget, transient rate-limit recovery,
 * and failover across active models so a slow/overloaded/retired model never
 * leaks raw errors or triggers 504s.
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
  let primaryMeaningfulError: unknown;
  let primaryRateLimitDelayMs: number | null = null;

  const runCandidate = async (
    candidateId: string,
    desiredTimeoutMs: number,
  ): Promise<T> => {
    const remainingBudgetMs = maxTotalBudgetMs - (Date.now() - startedAt);
    const model = createByokModel({
      ...parsed,
      model: candidateId,
    });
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
      throw timedOut
        ? new Error(
            `AI model "${candidateId}" timed out after ${Math.round(thisTimeoutMs / 1000)}s.`,
          )
        : error;
    } finally {
      clearTimeout(timer);
    }
  };

  for (let i = 0; i < orderedCandidates.length; i += 1) {
    const remainingBudgetMs = maxTotalBudgetMs - (Date.now() - startedAt);
    // WHY: Never launch a paid retry when insufficient time remains to complete
    // a full response—otherwise the retry aborts mid-generation and wastes credits.
    if (i > 0 && remainingBudgetMs < minRemainingForRetryMs) {
      break;
    }

    const candidateId = orderedCandidates[i]!;
    const desiredTimeoutMs =
      i === 0 ? firstAttemptTimeoutMs : fallbackAttemptTimeoutMs;

    try {
      return await runCandidate(candidateId, desiredTimeoutMs);
    } catch (normalizedError) {
      lastError = normalizedError;
      if (!primaryMeaningfulError && !isModelNotFoundError(normalizedError)) {
        primaryMeaningfulError = normalizedError;
      }
      if (i === 0) {
        primaryRateLimitDelayMs =
          extractTemporaryRateLimitDelayMs(normalizedError);
      }

      if (!isModelAvailabilityError(normalizedError)) {
        throw normalizedError;
      }
    }
  }

  // WHY: If the primary model hit a brief per-minute TPM rate limit (common on Groq
  // free tier right after Clarification Rounds 1 & 2) and fallbacks failed or were
  // unavailable, wait the short suggested cooldown and retry the primary model once.
  const primaryId = orderedCandidates[0];
  if (primaryId && primaryRateLimitDelayMs !== null) {
    const remainingAfterWait =
      maxTotalBudgetMs - (Date.now() - startedAt) - primaryRateLimitDelayMs;
    if (remainingAfterWait >= minRemainingForRetryMs) {
      await new Promise((resolve) =>
        setTimeout(resolve, primaryRateLimitDelayMs),
      );
      try {
        return await runCandidate(primaryId, firstAttemptTimeoutMs);
      } catch (retryError) {
        lastError = retryError;
        if (!isModelNotFoundError(retryError)) {
          primaryMeaningfulError = retryError;
        }
      }
    }
  }

  // Prefer the real primary error (e.g. 429/413/timeout/JSON) over a trailing 404
  // from a secondary fallback model that the user's key doesn't have access to.
  throw (
    primaryMeaningfulError ??
    lastError ??
    new Error("No active model was available for this API key.")
  );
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
    ctx.statusCode === 402 ||
    lower.includes("more credits") ||
    lower.includes("insufficient credits") ||
    lower.includes("credit balance is too low")
  ) {
    return "This provider account has insufficient credits for the selected model. Add billing credits or switch to Groq (free).";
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
    return `This project specification exceeded Groq's free per-request token limit (12K TPM). Condense your spec to ~${GROQ_SPEC_BUDGET.recommendedMaxWords.toLocaleString()}–${GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words or switch to ChatGPT (OpenAI) or Claude for large PRDs.`;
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
    return "The AI provider returned an upstream error. Please tap Continue again in a few seconds—or switch to another provider.";
  }

  if (
    lower.includes("abort") ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  ) {
    return "The AI provider took too long to respond and the request timed out. Please tap Continue again—or switch to another model/provider.";
  }

  if (
    ctx.statusCode === 529 ||
    lower.includes("529") ||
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

  if (
    (lower.includes("model") &&
      (lower.includes("not found") ||
        lower.includes("does not exist") ||
        lower.includes("do not have access"))) ||
    lower.includes("model_not_found")
  ) {
    return "The selected model is not enabled for this API key. Check your key's model permissions in your provider console, or clear any custom model override in Settings.";
  }

  return message.length > 260 ? `${message.slice(0, 260)}...` : message;
}
