import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    email: v.string(),
    passwordHash: v.optional(v.string()),
    name: v.string(),
    emailVerified: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
  }).index("by_email", ["email"]),

  sessions: defineTable({
    userId: v.id("users"),
    tokenHash: v.string(),
    expiresAt: v.number(),
    createdAt: v.string(),
  })
    .index("by_tokenHash", ["tokenHash"])
    .index("by_userId", ["userId"]),

  user_profiles: defineTable({
    userId: v.id("users"),
    fullName: v.string(),
    email: v.string(),
    phone: v.string(),
    builderProfile: v.string(),
    defaultAgentTargets: v.array(v.string()),
    preferredProvider: v.string(),
    onboardingCompleted: v.boolean(),
    createdAt: v.string(),
    updatedAt: v.string(),
  }).index("by_userId", ["userId"]),

  leads: defineTable({
    userId: v.optional(v.id("users")),
    fullName: v.string(),
    email: v.string(),
    phone: v.string(),
    source: v.string(),
    createdAt: v.string(),
  })
    .index("by_email", ["email"])
    .index("by_userId", ["userId"]),

  user_api_keys: defineTable({
    userId: v.id("users"),
    provider: v.string(),
    encryptedKey: v.string(),
    iv: v.string(),
    authTag: v.string(),
    keyHint: v.string(),
    preferredModel: v.optional(v.string()),
    createdAt: v.string(),
    updatedAt: v.string(),
  })
    .index("by_userId", ["userId"])
    .index("by_user_provider", ["userId", "provider"]),

  projects: defineTable({
    userId: v.id("users"),
    name: v.string(),
    slug: v.string(),
    stackSummary: v.string(),
    rawSpecText: v.string(),
    sourceFileName: v.optional(v.string()),
    sourceFileKey: v.optional(v.string()),
    sourceFileSize: v.optional(v.number()),
    blueprintJson: v.any(),
    createdAt: v.string(),
    updatedAt: v.string(),
  }).index("by_user_updated", ["userId", "updatedAt"]),
});
