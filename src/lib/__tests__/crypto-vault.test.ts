import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptApiKey,
  encryptApiKey,
  maskApiKey,
} from "@/lib/crypto-vault";

describe("AES-256-GCM API Key Vault (src/lib/crypto-vault.ts)", () => {
  const testSecretHex = randomBytes(32).toString("hex");
  const testSecretBase64 = randomBytes(32).toString("base64");

  it("encrypts and decrypts a user API key cleanly with hex and base64 server secrets", () => {
    const rawKey = "AIzaSyD-ExampleGeminiKey987654321";

    const encHex = encryptApiKey(rawKey, testSecretHex);
    expect(encHex.encryptedKey).not.toContain(rawKey);
    expect(encHex.keyHint).toBe("AIza••••4321");
    expect(decryptApiKey(encHex, testSecretHex)).toBe(rawKey);

    const encB64 = encryptApiKey(rawKey, testSecretBase64);
    expect(decryptApiKey(encB64, testSecretBase64)).toBe(rawKey);
  });

  it("uses a unique random IV on every encryption call", () => {
    const rawKey = "sk-ant-api03-unique-iv-test-value";
    const first = encryptApiKey(rawKey, testSecretHex);
    const second = encryptApiKey(rawKey, testSecretHex);

    expect(first.iv).not.toBe(second.iv);
    expect(first.encryptedKey).not.toBe(second.encryptedKey);
    expect(decryptApiKey(first, testSecretHex)).toBe(rawKey);
    expect(decryptApiKey(second, testSecretHex)).toBe(rawKey);
  });

  it("rejects tampered ciphertext or wrong decryption secret", () => {
    const rawKey = "sk-proj-tamper-check-1234567890";
    const encrypted = encryptApiKey(rawKey, testSecretHex);

    const wrongSecret = randomBytes(32).toString("hex");
    expect(() => decryptApiKey(encrypted, wrongSecret)).toThrow();

    const tampered = {
      ...encrypted,
      encryptedKey: Buffer.from("tampered-payload").toString("base64"),
    };
    expect(() => decryptApiKey(tampered, testSecretHex)).toThrow();
  });

  it("masks short and standard keys safely without exposing middle characters", () => {
    expect(maskApiKey("AIzaSy1234567890ABCD")).toBe("AIza••••ABCD");
    expect(maskApiKey("short")).toBe("••••");
  });

  it("throws a clear error when KEY_ENCRYPTION_SECRET is missing or malformed", () => {
    expect(() => encryptApiKey("AIzaSyValidKey1234", "")).toThrow(
      /KEY_ENCRYPTION_SECRET/,
    );
    expect(() => encryptApiKey("AIzaSyValidKey1234", "too-short")).toThrow(
      /32-byte/,
    );
  });
});
