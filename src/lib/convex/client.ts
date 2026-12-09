import "server-only";

import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { ConvexHttpClient } from "convex/browser";

export const SESSION_COOKIE_NAME = "gf_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

export function getConvexUrl(): string {
  const url = (
    process.env.CONVEX_URL ??
    process.env.NEXT_PUBLIC_CONVEX_URL ??
    ""
  ).trim();
  if (!url) {
    throw new Error("NEXT_PUBLIC_CONVEX_URL is not configured.");
  }
  return url;
}

export function getConvexServerSecret(): string {
  const secret = (process.env.CONVEX_SERVER_SECRET ?? "").trim();
  if (!secret || secret.length < 16) {
    throw new Error("CONVEX_SERVER_SECRET is not configured on the server.");
  }
  return secret;
}

export function getConvexHttpClient(): ConvexHttpClient {
  return new ConvexHttpClient(getConvexUrl());
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const salt = parts[1];
  const expectedHex = parts[2];
  if (!salt || !expectedHex) {
    return false;
  }
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export function generateSessionToken(): {
  rawToken: string;
  tokenHash: string;
} {
  const rawToken = randomBytes(32).toString("base64url");
  return {
    rawToken,
    tokenHash: hashSessionToken(rawToken),
  };
}
