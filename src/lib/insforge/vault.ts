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
import { getInsForgeAdminClient } from "@/lib/insforge/server";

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

interface StoredKeyRow {
  provider: AiProviderId;
  key_hint: string;
  preferred_model: string | null;
  updated_at: string;
}

interface EncryptedKeyRow extends StoredKeyRow {
  encrypted_key: string;
  iv: string;
  auth_tag: string;
}

function toSummary(row: StoredKeyRow): SavedApiKeySummary {
  return {
    provider: row.provider,
    keyHint: row.key_hint,
    preferredModel: row.preferred_model ?? null,
    updatedAt: row.updated_at,
  };
}

/**
 * Lists the user's saved API key providers as masked summaries only.
 * Never returns ciphertext or plaintext keys to callers.
 */
export const listMaskedUserApiKeys = cache(
  async (userId: string): Promise<SavedApiKeySummary[]> => {
    const admin = getInsForgeAdminClient();
    const { data, error } = await admin.database
      .from("user_api_keys")
      .select("provider, key_hint, preferred_model, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error || !Array.isArray(data)) {
      return [];
    }

    return (data as Array<Omit<StoredKeyRow, "provider"> & { provider: string }>)
      .filter((row): row is StoredKeyRow =>
        aiProviderIdSchema.safeParse(row.provider).success,
      )
      .map(toSummary);
  },
);

/**
 * Encrypts a user's BYOK key with AES-256-GCM and upserts it into public.user_api_keys.
 */
export async function upsertUserApiKey(params: {
  userId: string;
  provider: AiProviderId;
  apiKey: string;
  preferredModel?: string | null;
}): Promise<SavedApiKeySummary> {
  const encrypted = encryptApiKey(params.apiKey);
  const admin = getInsForgeAdminClient();
  const now = new Date().toISOString();
  const preferredModel = params.preferredModel?.trim() || null;

  const { data, error } = await admin.database
    .from("user_api_keys")
    .upsert(
      [
        {
          user_id: params.userId,
          provider: params.provider,
          encrypted_key: encrypted.encryptedKey,
          iv: encrypted.iv,
          auth_tag: encrypted.authTag,
          key_hint: encrypted.keyHint,
          preferred_model: preferredModel,
          updated_at: now,
        },
      ],
      { onConflict: "user_id,provider" },
    )
    .select("provider, key_hint, preferred_model, updated_at")
    .maybeSingle();

  if (error || !data) {
    throw new Error(error?.message || "Could not save API key to vault.");
  }

  return toSummary(data as StoredKeyRow);
}

/**
 * Permanently deletes a saved provider key for the given user.
 */
export async function deleteUserApiKey(
  userId: string,
  provider: AiProviderId,
): Promise<void> {
  const admin = getInsForgeAdminClient();
  const { error } = await admin.database
    .from("user_api_keys")
    .delete()
    .eq("user_id", userId)
    .eq("provider", provider);

  if (error) {
    throw new Error(error.message || "Could not delete saved API key.");
  }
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
    const admin = getInsForgeAdminClient();
    const { data, error } = await admin.database
      .from("user_api_keys")
      .select(
        "provider, encrypted_key, iv, auth_tag, key_hint, preferred_model, updated_at",
      )
      .eq("user_id", userId)
      .eq("provider", input.provider)
      .maybeSingle();

    if (error || !data) {
      throw new VaultKeyNotFoundError(input.provider);
    }

    const row = data as EncryptedKeyRow;
    const apiKey = decryptApiKey({
      encryptedKey: row.encrypted_key,
      iv: row.iv,
      authTag: row.auth_tag,
    });

    return {
      provider: input.provider,
      apiKey,
      model: input.model || row.preferred_model || undefined,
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
