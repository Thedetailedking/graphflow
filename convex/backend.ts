import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";

function assertServerSecret(provided: string) {
  const expected = process.env.CONVEX_SERVER_SECRET;
  if (!expected || expected.length < 16) {
    throw new Error("CONVEX_SERVER_SECRET is not configured on Convex.");
  }
  if (provided.length !== expected.length) {
    throw new Error("Unauthorized Convex server call.");
  }
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  if (diff !== 0) {
    throw new Error("Unauthorized Convex server call.");
  }
}

/* ============================================================================
 * AUTH: USERS & SESSIONS
 * ========================================================================== */

export const getUserByEmail = query({
  args: {
    serverSecret: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalized = args.email.trim().toLowerCase();
    return await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .first();
  },
});

export const createUserWithPassword = mutation({
  args: {
    serverSecret: v.string(),
    email: v.string(),
    passwordHash: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalized = args.email.trim().toLowerCase();
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalized))
      .first();

    if (existing) {
      return { conflict: true as const, user: null };
    }

    const now = new Date().toISOString();
    const id = await ctx.db.insert("users", {
      email: normalized,
      passwordHash: args.passwordHash,
      name: args.name.trim() || normalized.split("@")[0] || "Builder",
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    const user = await ctx.db.get(id);
    return { conflict: false as const, user };
  },
});

export const createSession = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    tokenHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const now = new Date().toISOString();
    await ctx.db.insert("sessions", {
      userId: args.userId,
      tokenHash: args.tokenHash,
      expiresAt: args.expiresAt,
      createdAt: now,
    });
    return { ok: true };
  },
});

export const getSessionByTokenHash = query({
  args: {
    serverSecret: v.string(),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", args.tokenHash))
      .first();

    if (!session || session.expiresAt < Date.now()) {
      return null;
    }

    const user = await ctx.db.get(session.userId);
    if (!user) {
      return null;
    }

    const profile = await ctx.db
      .query("user_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .first();

    return {
      sessionId: session._id,
      expiresAt: session.expiresAt,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
      },
      profile,
    };
  },
});

export const deleteSessionByTokenHash = mutation({
  args: {
    serverSecret: v.string(),
    tokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_tokenHash", (q) => q.eq("tokenHash", args.tokenHash))
      .first();
    if (session) {
      await ctx.db.delete(session._id);
    }
    return { deleted: Boolean(session) };
  },
});

/* ============================================================================
 * USER PROFILES & LEADS
 * ========================================================================== */

export const getUserProfileByUserId = query({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    return await ctx.db
      .query("user_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();
  },
});

export const syncUserProfileAndLead = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.optional(v.id("users")),
    fullName: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    source: v.optional(v.string()),
    preserveExistingName: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalizedEmail = args.email.trim().toLowerCase();
    const providedName =
      args.fullName.trim() || normalizedEmail.split("@")[0] || "Builder";
    const normalizedPhone = (args.phone ?? "").trim();
    const now = new Date().toISOString();

    let profile = null;
    let effectiveName = providedName;

    if (args.userId) {
      const existing = await ctx.db
        .query("user_profiles")
        .withIndex("by_userId", (q) => q.eq("userId", args.userId!))
        .first();

      const mergedPhone = normalizedPhone || existing?.phone || "";
      const mergedName =
        args.preserveExistingName && existing?.fullName?.trim()
          ? existing.fullName.trim()
          : providedName || existing?.fullName || "Builder";
      effectiveName = mergedName;

      if (existing) {
        await ctx.db.patch(existing._id, {
          fullName: mergedName,
          email: normalizedEmail,
          phone: mergedPhone,
          updatedAt: now,
        });
        profile = await ctx.db.get(existing._id);
      } else {
        const profileId = await ctx.db.insert("user_profiles", {
          userId: args.userId,
          fullName: mergedName,
          email: normalizedEmail,
          phone: mergedPhone,
          builderProfile: "first-time",
          defaultAgentTargets: ["t3-code", "codex"],
          preferredProvider: "groq",
          onboardingCompleted: false,
          createdAt: now,
          updatedAt: now,
        });
        profile = await ctx.db.get(profileId);
      }
    }

    const existingLead = await ctx.db
      .query("leads")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .first();

    const effectivePhone =
      normalizedPhone || existingLead?.phone || "pending";
    const leadName =
      args.preserveExistingName && existingLead?.fullName?.trim()
        ? existingLead.fullName.trim()
        : effectiveName;

    if (existingLead) {
      await ctx.db.patch(existingLead._id, {
        ...(args.userId ? { userId: args.userId } : {}),
        fullName: leadName,
        phone: effectivePhone,
      });
    } else {
      await ctx.db.insert("leads", {
        ...(args.userId ? { userId: args.userId } : {}),
        fullName: leadName,
        email: normalizedEmail,
        phone: effectivePhone,
        source: args.source ?? "account-signup",
        createdAt: now,
      });
    }

    return profile;
  },
});

export const updateUserProfile = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
    builderProfile: v.optional(v.string()),
    defaultAgentTargets: v.optional(v.array(v.string())),
    preferredProvider: v.optional(v.string()),
    onboardingCompleted: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const existing = await ctx.db
      .query("user_profiles")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .first();

    if (!existing) {
      return null;
    }

    const patch: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };
    if (args.fullName !== undefined) patch.fullName = args.fullName;
    if (args.phone !== undefined) patch.phone = args.phone;
    if (args.builderProfile !== undefined)
      patch.builderProfile = args.builderProfile;
    if (args.defaultAgentTargets !== undefined)
      patch.defaultAgentTargets = args.defaultAgentTargets;
    if (args.preferredProvider !== undefined)
      patch.preferredProvider = args.preferredProvider;
    if (args.onboardingCompleted !== undefined)
      patch.onboardingCompleted = args.onboardingCompleted;

    await ctx.db.patch(existing._id, patch);
    return await ctx.db.get(existing._id);
  },
});

export const insertLead = mutation({
  args: {
    serverSecret: v.string(),
    fullName: v.string(),
    email: v.string(),
    phone: v.string(),
    source: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalizedEmail = args.email.trim().toLowerCase();
    const existing = await ctx.db
      .query("leads")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        fullName: args.fullName,
        phone: args.phone,
        source: args.source,
      });
      return { id: existing._id };
    }

    const id = await ctx.db.insert("leads", {
      fullName: args.fullName,
      email: normalizedEmail,
      phone: args.phone,
      source: args.source,
      createdAt: new Date().toISOString(),
    });
    return { id };
  },
});

/* ============================================================================
 * ENCRYPTED API KEY VAULT
 * ========================================================================== */

export const listUserApiKeys = query({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const rows = await ctx.db
      .query("user_api_keys")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .collect();

    return rows
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((row) => ({
        provider: row.provider,
        keyHint: row.keyHint,
        preferredModel: row.preferredModel ?? null,
        updatedAt: row.updatedAt,
      }));
  },
});

export const getEncryptedUserApiKey = query({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    provider: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    return await ctx.db
      .query("user_api_keys")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider),
      )
      .first();
  },
});

export const upsertUserApiKey = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    provider: v.string(),
    encryptedKey: v.string(),
    iv: v.string(),
    authTag: v.string(),
    keyHint: v.string(),
    preferredModel: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const now = new Date().toISOString();
    const existing = await ctx.db
      .query("user_api_keys")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider),
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, {
        encryptedKey: args.encryptedKey,
        iv: args.iv,
        authTag: args.authTag,
        keyHint: args.keyHint,
        preferredModel: args.preferredModel,
        updatedAt: now,
      });
      return {
        provider: args.provider,
        keyHint: args.keyHint,
        preferredModel: args.preferredModel ?? null,
        updatedAt: now,
      };
    }

    await ctx.db.insert("user_api_keys", {
      userId: args.userId,
      provider: args.provider,
      encryptedKey: args.encryptedKey,
      iv: args.iv,
      authTag: args.authTag,
      keyHint: args.keyHint,
      preferredModel: args.preferredModel,
      createdAt: now,
      updatedAt: now,
    });

    return {
      provider: args.provider,
      keyHint: args.keyHint,
      preferredModel: args.preferredModel ?? null,
      updatedAt: now,
    };
  },
});

export const deleteUserApiKey = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    provider: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const existing = await ctx.db
      .query("user_api_keys")
      .withIndex("by_user_provider", (q) =>
        q.eq("userId", args.userId).eq("provider", args.provider),
      )
      .first();
    if (existing) {
      await ctx.db.delete(existing._id);
    }
    return { deleted: Boolean(existing) };
  },
});

/* ============================================================================
 * SAVED PROJECTS & SPEC FILE STORAGE
 * ========================================================================== */

export const generateSpecUploadUrl = mutation({
  args: {
    serverSecret: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    return await ctx.storage.generateUploadUrl();
  },
});

export const getSpecFileUrl = query({
  args: {
    serverSecret: v.string(),
    storageId: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    return await ctx.storage.getUrl(args.storageId as Id<"_storage">);
  },
});

export const deleteSpecFile = mutation({
  args: {
    serverSecret: v.string(),
    storageId: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    await ctx.storage.delete(args.storageId as Id<"_storage">);
    return { deleted: true };
  },
});

export const listUserProjects = query({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const rows = await ctx.db
      .query("projects")
      .withIndex("by_user_updated", (q) => q.eq("userId", args.userId))
      .order("desc")
      .collect();

    return rows.map((row) => ({
      id: row._id,
      name: row.name,
      slug: row.slug,
      stackSummary: row.stackSummary,
      sourceFileName: row.sourceFileName ?? null,
      sourceFileSize: row.sourceFileSize ?? null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  },
});

export const getUserProjectById = query({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    projectId: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalizedId = ctx.db.normalizeId("projects", args.projectId);
    if (!normalizedId) return null;

    const row = await ctx.db.get(normalizedId);
    if (!row || row.userId !== args.userId) {
      return null;
    }

    return {
      id: row._id,
      userId: row.userId,
      name: row.name,
      slug: row.slug,
      stackSummary: row.stackSummary,
      rawSpecText: row.rawSpecText,
      sourceFileName: row.sourceFileName ?? null,
      sourceFileKey: row.sourceFileKey ?? null,
      sourceFileSize: row.sourceFileSize ?? null,
      blueprintJson: row.blueprintJson,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },
});

export const createUserProject = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    name: v.string(),
    slug: v.string(),
    stackSummary: v.string(),
    rawSpecText: v.string(),
    sourceFileName: v.optional(v.string()),
    sourceFileKey: v.optional(v.string()),
    sourceFileSize: v.optional(v.number()),
    blueprintJson: v.any(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const now = new Date().toISOString();
    const id = await ctx.db.insert("projects", {
      userId: args.userId,
      name: args.name,
      slug: args.slug,
      stackSummary: args.stackSummary,
      rawSpecText: args.rawSpecText,
      sourceFileName: args.sourceFileName,
      sourceFileKey: args.sourceFileKey,
      sourceFileSize: args.sourceFileSize,
      blueprintJson: args.blueprintJson,
      createdAt: now,
      updatedAt: now,
    });

    const row = await ctx.db.get(id);
    if (!row) {
      throw new Error("Could not save generated project.");
    }

    return {
      id: row._id,
      userId: row.userId,
      name: row.name,
      slug: row.slug,
      stackSummary: row.stackSummary,
      rawSpecText: row.rawSpecText,
      sourceFileName: row.sourceFileName ?? null,
      sourceFileKey: row.sourceFileKey ?? null,
      sourceFileSize: row.sourceFileSize ?? null,
      blueprintJson: row.blueprintJson,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },
});

export const updateUserProjectBlueprint = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    projectId: v.string(),
    name: v.string(),
    slug: v.string(),
    stackSummary: v.string(),
    blueprintJson: v.any(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalizedId = ctx.db.normalizeId("projects", args.projectId);
    if (!normalizedId) return null;

    const existing = await ctx.db.get(normalizedId);
    if (!existing || existing.userId !== args.userId) {
      return null;
    }

    const now = new Date().toISOString();
    await ctx.db.patch(normalizedId, {
      name: args.name,
      slug: args.slug,
      stackSummary: args.stackSummary,
      blueprintJson: args.blueprintJson,
      updatedAt: now,
    });

    const row = await ctx.db.get(normalizedId);
    if (!row) return null;

    return {
      id: row._id,
      userId: row.userId,
      name: row.name,
      slug: row.slug,
      stackSummary: row.stackSummary,
      rawSpecText: row.rawSpecText,
      sourceFileName: row.sourceFileName ?? null,
      sourceFileKey: row.sourceFileKey ?? null,
      sourceFileSize: row.sourceFileSize ?? null,
      blueprintJson: row.blueprintJson,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  },
});

export const deleteUserProject = mutation({
  args: {
    serverSecret: v.string(),
    userId: v.id("users"),
    projectId: v.string(),
  },
  handler: async (ctx, args) => {
    assertServerSecret(args.serverSecret);
    const normalizedId = ctx.db.normalizeId("projects", args.projectId);
    if (!normalizedId) return { deleted: false };

    const existing = await ctx.db.get(normalizedId);
    if (!existing || existing.userId !== args.userId) {
      return { deleted: false };
    }

    await ctx.db.delete(normalizedId);
    if (existing.sourceFileKey) {
      try {
        await ctx.storage.delete(existing.sourceFileKey as Id<"_storage">);
      } catch {
        // Non-fatal: DB row is already deleted
      }
    }

    return { deleted: true };
  },
});
