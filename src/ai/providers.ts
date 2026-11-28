import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModelV1 } from "ai";
import { z } from "zod";

export const AI_PROVIDER_IDS = ["google", "openai", "anthropic"] as const;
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
  google: {
    id: "google",
    name: "Google Gemini",
    featuredForBeginners: true,
    defaultModel: "gemini-2.5-flash",
    keyPrefixHint: "AIza...",
    docsUrl: "https://aistudio.google.com/apikey",
    summary:
      "Free API key via Google AI Studio (no credit card required). Fast and generous free tier.",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    featuredForBeginners: false,
    defaultModel: "gpt-4o-mini",
    keyPrefixHint: "sk-...",
    docsUrl: "https://platform.openai.com/api-keys",
    summary: "Fast structured generation using GPT-4o mini or your chosen OpenAI model.",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic Claude",
    featuredForBeginners: false,
    defaultModel: "claude-sonnet-4-20250514",
    keyPrefixHint: "sk-ant-...",
    docsUrl: "https://console.anthropic.com/settings/keys",
    summary: "High-precision architectural synthesis using Claude.",
  },
};

export const AI_PROVIDER_LIST: readonly AiProviderConfig[] =
  AI_PROVIDER_IDS.map((id) => AI_PROVIDERS[id]);

export interface ByokCredentials {
  provider: AiProviderId;
  apiKey: string;
  model?: string;
}

export const byokCredentialsSchema = z.object({
  provider: aiProviderIdSchema,
  apiKey: z.string().trim().min(8, "Please enter a valid API key."),
  model: z.string().trim().min(1).optional(),
});

/**
 * Creates a stateless Vercel AI SDK model using the caller's BYOK API key.
 * Keys are never read from server environment variables, never stored, and never logged.
 */
export function createByokModel(credentials: ByokCredentials): LanguageModelV1 {
  const { provider, apiKey, model } = byokCredentialsSchema.parse(credentials);
  const resolvedModel = model ?? AI_PROVIDERS[provider].defaultModel;

  switch (provider) {
    case "google": {
      const google = createGoogleGenerativeAI({ apiKey });
      return google(resolvedModel);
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

/**
 * Converts raw provider SDK errors into safe, user-friendly messages without
 * ever leaking API keys or sensitive headers.
 */
export function sanitizeAiError(error: unknown, rawApiKey?: string): string {
  let message =
    error instanceof Error ? error.message : "Unexpected AI provider error.";

  if (rawApiKey && rawApiKey.length >= 6) {
    message = message.split(rawApiKey).join("[REDACTED]");
  }

  const lower = message.toLowerCase();
  if (
    lower.includes("401") ||
    lower.includes("api key") ||
    lower.includes("invalid_api_key") ||
    lower.includes("unauthorized") ||
    lower.includes("authentication")
  ) {
    return "Your API key was rejected by the provider. Please double-check that you pasted the full key and that it is active.";
  }

  if (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted")
  ) {
    return "Your API provider rate limit or free-tier quota was reached. Wait a minute and try again, or switch providers.";
  }

  if (lower.includes("model") && lower.includes("not found")) {
    return "The selected model is not available for this API key. Try the default model for your provider.";
  }

  return message.length > 260 ? `${message.slice(0, 260)}...` : message;
}
