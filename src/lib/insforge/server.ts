import "server-only";

import { createAdminClient } from "@insforge/sdk";
import { createServerClient } from "@insforge/sdk/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import type { AgentTargetId, BuilderProfileId } from "@/domain";
import { normalizeAiProviderId, type AiProviderId } from "@/ai/providers";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  emailVerified?: boolean;
}

export interface UserProfileRecord {
  user_id: string;
  full_name: string;
  email: string;
  phone: string;
  builder_profile: BuilderProfileId;
  default_agent_targets: AgentTargetId[];
  preferred_provider: AiProviderId;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuthSession {
  user: AuthenticatedUser;
  profile: UserProfileRecord | null;
}

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required. Please sign in.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export function getInsForgeBaseUrl(): string {
  const url = (
    process.env.NEXT_PUBLIC_INSFORGE_URL ??
    process.env.INSFORGE_BASE_URL ??
    ""
  ).trim();
  if (!url) {
    throw new Error("NEXT_PUBLIC_INSFORGE_URL is not configured.");
  }
  return url;
}

export function getInsForgeAnonKey(): string {
  const anonKey = (
    process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY ??
    process.env.INSFORGE_ANON_KEY ??
    ""
  ).trim();
  if (!anonKey) {
    throw new Error("NEXT_PUBLIC_INSFORGE_ANON_KEY is not configured.");
  }
  return anonKey;
}

export function getRequestOrigin(request: Request): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  return new URL(request.url).origin;
}

export function getInsForgeAdminClient() {
  const baseUrl = getInsForgeBaseUrl();
  const apiKey = (process.env.INSFORGE_API_KEY ?? "").trim();
  if (!apiKey) {
    throw new Error("INSFORGE_API_KEY is not configured on the server.");
  }
  return createAdminClient({ baseUrl, apiKey });
}

export async function getInsForgeServerClient() {
  const baseUrl = getInsForgeBaseUrl();
  const anonKey = getInsForgeAnonKey();
  const cookieStore = await cookies();
  return createServerClient({
    baseUrl,
    anonKey,
    cookies: cookieStore,
  });
}

export async function getUserProfileById(
  userId: string,
): Promise<UserProfileRecord | null> {
  const admin = getInsForgeAdminClient();
  const { data, error } = await admin.database
    .from("user_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const record = data as UserProfileRecord;
  return {
    ...record,
    preferred_provider: normalizeAiProviderId(record.preferred_provider),
  };
}

export const getCurrentAuthSession = cache(
  async (): Promise<AuthSession | null> => {
    try {
      const client = await getInsForgeServerClient();
      const { data, error } = await client.auth.getCurrentUser();
      if (error || !data?.user?.id) {
        return null;
      }

      const user: AuthenticatedUser = {
        id: data.user.id,
        email: data.user.email,
        name:
          (typeof data.user.profile?.name === "string"
            ? data.user.profile.name
            : undefined) ?? undefined,
        emailVerified: data.user.emailVerified,
      };

      const profile = await getUserProfileById(user.id);
      return { user, profile };
    } catch {
      return null;
    }
  },
);

export async function requireAuthSession(): Promise<AuthSession> {
  const session = await getCurrentAuthSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

/**
 * Consistent server-side check for whether a signed-in user still needs to
 * provide a valid phone number (e.g., first-time Google/GitHub OAuth users).
 */
export function needsPhoneCompletion(
  profile: UserProfileRecord | null,
): boolean {
  if (!profile) return true;
  const trimmed = profile.phone.trim();
  if (!trimmed || trimmed.toLowerCase() === "pending") return true;
  return trimmed.replace(/\D/g, "").length < 7;
}

export async function syncUserProfileAndLead(params: {
  userId?: string | null;
  fullName: string;
  email: string;
  phone?: string;
  source?: string;
  preserveExistingName?: boolean;
}): Promise<UserProfileRecord | null> {
  const admin = getInsForgeAdminClient();
  const normalizedEmail = params.email.trim().toLowerCase();
  const providedName =
    params.fullName.trim() || normalizedEmail.split("@")[0] || "Builder";
  const normalizedPhone = (params.phone ?? "").trim();

  let profile: UserProfileRecord | null = null;
  let effectiveName = providedName;

  if (params.userId) {
    const existing = await getUserProfileById(params.userId);
    const mergedPhone = normalizedPhone || existing?.phone || "";
    const mergedName =
      params.preserveExistingName && existing?.full_name?.trim()
        ? existing.full_name.trim()
        : providedName || existing?.full_name || "Builder";
    effectiveName = mergedName;

    const { data } = await admin.database
      .from("user_profiles")
      .upsert(
        [
          {
            user_id: params.userId,
            full_name: mergedName,
            email: normalizedEmail,
            phone: mergedPhone,
            updated_at: new Date().toISOString(),
          },
        ],
        { onConflict: "user_id" },
      )
      .select()
      .maybeSingle();

    if (data) {
      const record = data as UserProfileRecord;
      profile = {
        ...record,
        preferred_provider: normalizeAiProviderId(record.preferred_provider),
      };
    }
  }

  // Keep public.leads cleanly synced without duplicates or name clobbering
  const { data: existingLead } = await admin.database
    .from("leads")
    .select("id, full_name, phone")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  const effectivePhone =
    normalizedPhone ||
    (existingLead && typeof existingLead.phone === "string"
      ? existingLead.phone
      : "") ||
    "pending";

  const leadName =
    params.preserveExistingName &&
    existingLead &&
    typeof existingLead.full_name === "string" &&
    existingLead.full_name.trim()
      ? existingLead.full_name.trim()
      : effectiveName;

  if (existingLead?.id) {
    await admin.database
      .from("leads")
      .update({
        ...(params.userId ? { user_id: params.userId } : {}),
        full_name: leadName,
        phone: effectivePhone,
      })
      .eq("id", existingLead.id);
  } else {
    await admin.database.from("leads").insert([
      {
        ...(params.userId ? { user_id: params.userId } : {}),
        full_name: leadName,
        email: normalizedEmail,
        phone: effectivePhone,
        source: params.source ?? "account-signup",
      },
    ]);
  }

  return profile;
}
