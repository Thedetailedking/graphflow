import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;

export interface EncryptedSecret {
  encryptedKey: string;
  iv: string;
  authTag: string;
  keyHint: string;
}

function resolveEncryptionKey(secretOverride?: string): Buffer {
  const raw = (secretOverride ?? process.env.KEY_ENCRYPTION_SECRET ?? "").trim();
  if (!raw) {
    throw new Error(
      "KEY_ENCRYPTION_SECRET is not configured on the server. Cannot encrypt or decrypt API keys.",
    );
  }

  // Accept either a 64-char hex string (32 bytes) or base64 encoding 32 bytes
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }

  const fromBase64 = Buffer.from(raw, "base64");
  if (fromBase64.byteLength === 32) {
    return fromBase64;
  }

  throw new Error(
    "KEY_ENCRYPTION_SECRET must be a 32-byte hex (64 chars) or base64 key.",
  );
}

/**
 * Produces a non-sensitive display preview such as "AIza••••9Xk2" so the
 * browser never needs to receive the decrypted API key again.
 */
export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (trimmed.length <= 8) {
    return "••••";
  }
  const prefix = trimmed.slice(0, 4);
  const suffix = trimmed.slice(-4);
  return `${prefix}••••${suffix}`;
}

/**
 * Encrypts a user's BYOK API key using AES-256-GCM before storing in Postgres.
 */
export function encryptApiKey(
  plaintextKey: string,
  secretOverride?: string,
): EncryptedSecret {
  const trimmed = plaintextKey.trim();
  if (trimmed.length < 8) {
    throw new Error("API key is too short to encrypt.");
  }

  const key = resolveEncryptionKey(secretOverride);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    encryptedKey: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyHint: maskApiKey(trimmed),
  };
}

/**
 * Decrypts a stored AES-256-GCM API key strictly in server memory for one request.
 */
export function decryptApiKey(
  payload: Pick<EncryptedSecret, "encryptedKey" | "iv" | "authTag">,
  secretOverride?: string,
): string {
  const key = resolveEncryptionKey(secretOverride);
  const iv = Buffer.from(payload.iv, "base64");
  const authTag = Buffer.from(payload.authTag, "base64");
  const ciphertext = Buffer.from(payload.encryptedKey, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
