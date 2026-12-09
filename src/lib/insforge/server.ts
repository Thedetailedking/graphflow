import "server-only";

import { cookies } from "next/headers";
import { cache } from "react";
import type { AgentTargetId, BuilderProfileId } from "@/domain";
import { normalizeAiProviderId, type AiProviderId } from "@/ai/providers";
import {
  generateSessionToken,
  getConvexHttpClient,
  getConvexServerSecret,
  hashPassword,
  hashSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  SESSION_TTL_SECONDS,
  verifyPassword,
} from "@/lib/convex/client";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };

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

interface ConvexProfileDoc {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  builderProfile: string;
  defaultAgentTargets: string[];
  preferredProvider: string;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

function mapConvexProfile(doc: ConvexProfileDoc | null | undefined): UserProfileRecord | null {
  if (!doc) return null;
  const builderProfile: BuilderProfileId =
    doc.builderProfile === "intermediate" || doc.builderProfile === "experienced"
      ? doc.builderProfile
      : "first-time";
  return {
    user_id: doc.userId,
    full_name: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    builder_profile: builderProfile,
    default_agent_targets: (doc.defaultAgentTargets.length > 0
      ? doc.defaultAgentTargets
      : ["t3-code", "codex"]) as AgentTargetId[],
    preferred_provider: normalizeAiProviderId(doc.preferredProvider),
    onboarding_completed: Boolean(doc.onboardingCompleted),
    created_at: doc.createdAt,
    updated_at: doc.updatedAt,
  };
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

export async function getUserProfileById(
  userId: string,
): Promise<UserProfileRecord | null> {
  try {
    const client = getConvexHttpClient();
    const doc = await client.query(api.backend.getUserProfileByUserId, {
      serverSecret: getConvexServerSecret(),
      userId: userId as Id<"users">,
    });
    return mapConvexProfile(doc);
  } catch {
    return null;
  }
}

export const getCurrentAuthSession = cache(
  async (): Promise<AuthSession | null> => {
    try {
      const cookieStore = await cookies();
      const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value?.trim();
      if (!rawToken) {
        return null;
      }

      const client = getConvexHttpClient();
      const result = await client.query(api.backend.getSessionByTokenHash, {
        serverSecret: getConvexServerSecret(),
        tokenHash: hashSessionToken(rawToken),
      });

      if (!result?.user?.id) {
        return null;
      }

      return {
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          emailVerified: result.user.emailVerified,
        },
        profile: mapConvexProfile(result.profile),
      };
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
 * provide a valid phone number (e.g., first-time OAuth users).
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
  const client = getConvexHttpClient();
  const doc = await client.mutation(api.backend.syncUserProfileAndLead, {
    serverSecret: getConvexServerSecret(),
    ...(params.userId ? { userId: params.userId as Id<"users"> } : {}),
    fullName: params.fullName,
    email: params.email,
    ...(params.phone !== undefined ? { phone: params.phone } : {}),
    ...(params.source !== undefined ? { source: params.source } : {}),
    ...(params.preserveExistingName !== undefined
      ? { preserveExistingName: params.preserveExistingName }
      : {}),
  });
  return mapConvexProfile(doc);
}

export async function updateUserProfileById(params: {
  userId: string;
  fullName?: string;
  phone?: string;
  builderProfile?: BuilderProfileId;
  defaultAgentTargets?: AgentTargetId[];
  preferredProvider?: AiProviderId;
  onboardingCompleted?: boolean;
}): Promise<UserProfileRecord | null> {
  const client = getConvexHttpClient();
  const doc = await client.mutation(api.backend.updateUserProfile, {
    serverSecret: getConvexServerSecret(),
    userId: params.userId as Id<"users">,
    ...(params.fullName !== undefined ? { fullName: params.fullName } : {}),
    ...(params.phone !== undefined ? { phone: params.phone } : {}),
    ...(params.builderProfile !== undefined
      ? { builderProfile: params.builderProfile }
      : {}),
    ...(params.defaultAgentTargets !== undefined
      ? { defaultAgentTargets: params.defaultAgentTargets }
      : {}),
    ...(params.preferredProvider !== undefined
      ? { preferredProvider: params.preferredProvider }
      : {}),
    ...(params.onboardingCompleted !== undefined
      ? { onboardingCompleted: params.onboardingCompleted }
      : {}),
  });
  return mapConvexProfile(doc);
}

export async function createSessionForUser(userId: string): Promise<string> {
  const { rawToken, tokenHash } = generateSessionToken();
  const client = getConvexHttpClient();
  await client.mutation(api.backend.createSession, {
    serverSecret: getConvexServerSecret(),
    userId: userId as Id<"users">,
    tokenHash,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return rawToken;
}

export async function revokeSessionByRawToken(rawToken: string): Promise<void> {
  const client = getConvexHttpClient();
  await client.mutation(api.backend.deleteSessionByTokenHash, {
    serverSecret: getConvexServerSecret(),
    tokenHash: hashSessionToken(rawToken),
  });
}

export async function registerUserWithEmailPassword(params: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<
  | { ok: true; user: AuthenticatedUser; profile: UserProfileRecord | null; sessionToken: string }
  | { ok: false; error: string }
> {
  const client = getConvexHttpClient();
  const passwordHash = hashPassword(params.password);
  const created = await client.mutation(api.backend.createUserWithPassword, {
    serverSecret: getConvexServerSecret(),
    email: params.email,
    passwordHash,
    name: params.fullName,
  });

  if (created.conflict || !created.user) {
    return {
      ok: false,
      error: "An account with this email already exists. Please sign in instead.",
    };
  }

  const profile = await syncUserProfileAndLead({
    userId: created.user._id,
    fullName: params.fullName,
    email: created.user.email,
    phone: params.phone,
    source: "account-signup",
  });

  const sessionToken = await createSessionForUser(created.user._id);
  return {
    ok: true,
    user: {
      id: created.user._id,
      email: created.user.email,
      name: created.user.name,
      emailVerified: created.user.emailVerified,
    },
    profile,
    sessionToken,
  };
}

export async function authenticateUserWithEmailPassword(params: {
  email: string;
  password: string;
}): Promise<
  | { ok: true; user: AuthenticatedUser; profile: UserProfileRecord | null; sessionToken: string }
  | { ok: false; error: string }
> {
  const client = getConvexHttpClient();
  const userDoc = await client.query(api.backend.getUserByEmail, {
    serverSecret: getConvexServerSecret(),
    email: params.email,
  });

  if (
    !userDoc ||
    !userDoc.passwordHash ||
    !verifyPassword(params.password, userDoc.passwordHash)
  ) {
    return { ok: false, error: "Invalid email or password." };
  }

  let profile = await getUserProfileById(userDoc._id);
  if (!profile) {
    profile = await syncUserProfileAndLead({
      userId: userDoc._id,
      fullName: userDoc.name || userDoc.email.split("@")[0] || "Builder",
      email: userDoc.email,
      source: "account-signin",
      preserveExistingName: true,
    });
  }

  const sessionToken = await createSessionForUser(userDoc._id);
  return {
    ok: true,
    user: {
      id: userDoc._id,
      email: userDoc.email,
      name: userDoc.name,
      emailVerified: userDoc.emailVerified,
    },
    profile,
    sessionToken,
  };
}
