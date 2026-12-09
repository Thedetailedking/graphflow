import "server-only";

import { cache } from "react";
import { z } from "zod";
import {
  aiProviderIdSchema,
  customBaseUrlSchema,
  type AiProviderId,
  type ByokCredentials,
} from "@/ai/providers";
import { decryptApiKey, encryptApiKey } from "@/lib/crypto-vault";
import {
  getConvexHttpClient,
  getConvexServerSecret,
} from "@/lib/convex/client";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

export interface SavedApiKeySummary {
  provider: AiProviderId;
  keyHint: string;
  preferredModel: string | null;
  updatedAt: string;
}

export const credentialInputSchema = z.union([
  z.object({
    provider: aiProviderIdSchema,
    useSavedKey: z.literal(true),
    model: z.string().trim().min(1).optional(),
    baseUrl: customBaseUrlSchema.optional(),
  }),
  z.object({
    provider: aiProviderIdSchema,
    useSavedKey: z.literal(false).optional(),
    apiKey: z.string().trim().min(8, "Please enter a valid API key."),
    model: z.string().trim().min(1).optional(),
    baseUrl: customBaseUrlSchema.optional(),
  }),
]);

export type CredentialInput = z.infer<typeof credentialInputSchema>;

export class VaultKeyNotFoundError extends Error {
  constructor(provider: AiProviderId) {
    super(
      `No saved API key found for ${provider}. Save one in Settings or paste a session key.`,
    );
    this.name = "VaultKeyNotFoundError";
  }
}

/**
 * Lists the user's saved API key providers as masked summaries only.
 * Never returns ciphertext or plaintext keys to callers.
 */
export const listMaskedUserApiKeys = cache(
  async (userId: string): Promise<SavedApiKeySummary[]> => {
    try {
      const client = getConvexHttpClient();
      const rows = await client.query(api.backend.listUserApiKeys, {
        serverSecret: getConvexServerSecret(),
        userId: userId as Id<"users">,
      });

      return rows
        .filter((row): row is SavedApiKeySummary =>
          aiProviderIdSchema.safeParse(row.provider).success,
        )
        .map((row) => ({
          provider: row.provider,
          keyHint: row.keyHint,
          preferredModel: row.preferredModel ?? null,
          updatedAt: row.updatedAt,
        }));
    } catch {
      return [];
    }
  },
);

/**
 * Encrypts a user's BYOK key with AES-256-GCM and upserts it into Convex user_api_keys.
 */
export async function upsertUserApiKey(params: {
  userId: string;
  provider: AiProviderId;
  apiKey: string;
  preferredModel?: string | null;
}): Promise<SavedApiKeySummary> {
  const encrypted = encryptApiKey(params.apiKey);
  const client = getConvexHttpClient();
  const preferredModel = params.preferredModel?.trim() || undefined;

  const saved = await client.mutation(api.backend.upsertUserApiKey, {
    serverSecret: getConvexServerSecret(),
    userId: params.userId as Id<"users">,
    provider: params.provider,
    encryptedKey: encrypted.encryptedKey,
    iv: encrypted.iv,
    authTag: encrypted.authTag,
    keyHint: encrypted.keyHint,
    ...(preferredModel ? { preferredModel } : {}),
  });

  return {
    provider: saved.provider as AiProviderId,
    keyHint: saved.keyHint,
    preferredModel: saved.preferredModel ?? null,
    updatedAt: saved.updatedAt,
  };
}

/**
 * Permanently deletes a saved provider key for the given user.
 */
export async function deleteUserApiKey(
  userId: string,
  provider: AiProviderId,
): Promise<void> {
  const client = getConvexHttpClient();
  await client.mutation(api.backend.deleteUserApiKey, {
    serverSecret: getConvexServerSecret(),
    userId: userId as Id<"users">,
    provider,
  });
}

/**
 * Resolves either a one-time session key or an AES-256-GCM encrypted saved key
 * strictly in server memory for the duration of a single AI request.
 */
export async function resolveUserAiCredentials(
  userId: string,
  input: CredentialInput,
): Promise<ByokCredentials> {
  if (input.useSavedKey === true) {
    const client = getConvexHttpClient();
    const row = await client.query(api.backend.getEncryptedUserApiKey, {
      serverSecret: getConvexServerSecret(),
      userId: userId as Id<"users">,
      provider: input.provider,
    });

    if (!row) {
      throw new VaultKeyNotFoundError(input.provider);
    }

    const apiKey = decryptApiKey({
      encryptedKey: row.encryptedKey,
      iv: row.iv,
      authTag: row.authTag,
    });

    return {
      provider: input.provider,
      apiKey,
      model: input.model || row.preferredModel || undefined,
      baseUrl: input.baseUrl,
    };
  }

  return {
    provider: input.provider,
    apiKey: input.apiKey,
    model: input.model,
    baseUrl: input.baseUrl,
  };
}
