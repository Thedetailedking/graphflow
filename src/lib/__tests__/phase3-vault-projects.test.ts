import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBlueprintFromPreset } from "@/domain";
import { encryptApiKey } from "@/lib/crypto-vault";

const TEST_SECRET =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const {
  mockRequireAuthSession,
  mockConvexQuery,
  mockConvexMutation,
} = vi.hoisted(() => ({
  mockRequireAuthSession: vi.fn(),
  mockConvexQuery: vi.fn(),
  mockConvexMutation: vi.fn(),
}));

vi.mock("@/lib/insforge/server", () => {
  class UnauthorizedError extends Error {
    constructor(message = "Authentication required. Please sign in.") {
      super(message);
      this.name = "UnauthorizedError";
    }
  }
  return {
    UnauthorizedError,
    requireAuthSession: mockRequireAuthSession,
  };
});

vi.mock("@/lib/convex/client", async () => {
  const actual = await vi.importActual<typeof import("@/lib/convex/client")>(
    "@/lib/convex/client",
  );
  return {
    ...actual,
    getConvexServerSecret: () => "test-convex-server-secret-123456",
    getConvexHttpClient: () => ({
      query: mockConvexQuery,
      mutation: mockConvexMutation,
    }),
  };
});

import { GET as keysGet, POST as keysPost } from "@/app/api/keys/route";
import { DELETE as keyDelete } from "@/app/api/keys/[provider]/route";
import { GET as projectsGet } from "@/app/api/projects/route";
import {
  DELETE as projectDelete,
  GET as projectGet,
} from "@/app/api/projects/[id]/route";
import { GET as projectDocumentGet } from "@/app/api/projects/[id]/document/route";
import { hashPassword, verifyPassword } from "@/lib/convex/client";
import {
  buildStackSummary,
  sanitizeStorageFileName,
} from "@/lib/insforge/projects";
import {
  resolveUserAiCredentials,
  VaultKeyNotFoundError,
} from "@/lib/insforge/vault";

const USER_ID = "j9711111122223333444455555";
const PROJECT_ID = "jd7aaaaaabbbbccccddddeeee";

describe("Phase 3 — Encrypted API Key Vault & Saved Projects API (Convex)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.KEY_ENCRYPTION_SECRET = TEST_SECRET;
    mockRequireAuthSession.mockResolvedValue({
      user: { id: USER_ID, email: "builder@example.com" },
      profile: null,
    });
  });

  it("hashes and verifies passwords with salted scrypt safely", () => {
    const hash = hashPassword("MyStrongPass123!");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("MyStrongPass123!", hash)).toBe(true);
    expect(verifyPassword("WrongPass!", hash)).toBe(false);
  });

  it("blocks unauthenticated requests on /api/keys and /api/projects with HTTP 401", async () => {
    const { UnauthorizedError } = await import("@/lib/insforge/server");
    mockRequireAuthSession.mockRejectedValue(new UnauthorizedError());

    expect((await keysGet()).status).toBe(401);
    expect(
      (
        await keysPost(
          new Request("http://localhost/api/keys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              provider: "groq",
              apiKey: "gsk_TestKey12345678",
            }),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await keyDelete(
          new Request("http://localhost/api/keys/groq", { method: "DELETE" }),
          { params: Promise.resolve({ provider: "groq" }) },
        )
      ).status,
    ).toBe(401);
    expect((await projectsGet()).status).toBe(401);
    expect(
      (
        await projectGet(
          new Request(`http://localhost/api/projects/${PROJECT_ID}`),
          { params: Promise.resolve({ id: PROJECT_ID }) },
        )
      ).status,
    ).toBe(401);
  });

  it("POST /api/keys encrypts the key before upsert and never leaks plaintext or ciphertext in response", async () => {
    let savedArgs: Record<string, unknown> = {};
    mockConvexMutation.mockImplementation(
      async (_fn: unknown, args: Record<string, unknown>) => {
        savedArgs = args;
        return {
          provider: args.provider,
          keyHint: args.keyHint,
          preferredModel: args.preferredModel ?? null,
          updatedAt: "2026-12-09T00:00:00.000Z",
        };
      },
    );

    const rawSecret = "gsk_SuperSecretGroqKey998877";
    const res = await keysPost(
      new Request("http://localhost/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "groq",
          apiKey: rawSecret,
          preferredModel: "llama-3.3-70b-versatile",
        }),
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      key: {
        provider: string;
        keyHint: string;
        preferredModel: string | null;
      };
    };
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain(rawSecret);
    expect(serialized).not.toContain("encryptedKey");
    expect(json.key.provider).toBe("groq");
    expect(json.key.keyHint).toBe("gsk_••••8877");
    expect(json.key.preferredModel).toBe("llama-3.3-70b-versatile");

    expect(savedArgs.encryptedKey).toBeTruthy();
    expect(savedArgs.encryptedKey).not.toBe(rawSecret);
    expect(savedArgs.iv).toBeTruthy();
    expect(savedArgs.authTag).toBeTruthy();
  });

  it("DELETE /api/keys/[provider] validates provider and deletes saved key", async () => {
    const badRes = await keyDelete(
      new Request("http://localhost/api/keys/invalid", { method: "DELETE" }),
      { params: Promise.resolve({ provider: "invalid" }) },
    );
    expect(badRes.status).toBe(400);

    mockConvexMutation.mockResolvedValue({ deleted: true });

    const okRes = await keyDelete(
      new Request("http://localhost/api/keys/openai", { method: "DELETE" }),
      { params: Promise.resolve({ provider: "openai" }) },
    );
    expect(okRes.status).toBe(200);
    expect(mockConvexMutation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ userId: USER_ID, provider: "openai" }),
    );
  });

  it("resolveUserAiCredentials decrypts saved keys in memory and handles missing keys cleanly", async () => {
    const rawKey = "sk-ant-api03-vault-test-key-4321";
    const encrypted = encryptApiKey(rawKey, TEST_SECRET);

    mockConvexQuery.mockResolvedValueOnce({
      provider: "anthropic",
      encryptedKey: encrypted.encryptedKey,
      iv: encrypted.iv,
      authTag: encrypted.authTag,
      keyHint: encrypted.keyHint,
      preferredModel: "claude-sonnet-4-20250514",
      updatedAt: "2026-11-28T00:00:00.000Z",
    });

    const resolved = await resolveUserAiCredentials(USER_ID, {
      provider: "anthropic",
      useSavedKey: true,
    });
    expect(resolved).toEqual({
      provider: "anthropic",
      apiKey: rawKey,
      model: "claude-sonnet-4-20250514",
    });

    mockConvexQuery.mockClear();
    const sessionResolved = await resolveUserAiCredentials(USER_ID, {
      provider: "openai",
      apiKey: "sk-session-only-9876",
    });
    expect(sessionResolved.apiKey).toBe("sk-session-only-9876");
    expect(mockConvexQuery).not.toHaveBeenCalled();

    mockConvexQuery.mockResolvedValueOnce(null);
    await expect(
      resolveUserAiCredentials(USER_ID, {
        provider: "groq",
        useSavedKey: true,
      }),
    ).rejects.toBeInstanceOf(VaultKeyNotFoundError);
  });

  it("GET /api/projects/[id] deterministically re-renders bundle with 0 validation errors", async () => {
    const blueprint = createBlueprintFromPreset({
      projectName: "CareFlow Clinic",
      tagline: "Hospital patient management",
      overview: "Manage appointments, billing, and doctors.",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code", "codex"],
    });

    mockConvexQuery.mockResolvedValueOnce({
      id: PROJECT_ID,
      userId: USER_ID,
      name: blueprint.project.name,
      slug: blueprint.project.slug,
      stackSummary: buildStackSummary(blueprint),
      rawSpecText: "Original hospital spec text...",
      sourceFileName: "careflow-spec.pdf",
      sourceFileKey: "kg2storageid123",
      sourceFileSize: 4096,
      blueprintJson: blueprint,
      createdAt: "2026-11-28T00:00:00.000Z",
      updatedAt: "2026-11-28T00:00:00.000Z",
    });

    const res = await projectGet(
      new Request(`http://localhost/api/projects/${PROJECT_ID}`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      project: { id: string; hasSourceDocument: boolean; rawSpecText: string };
      bundle: { projectSlug: string; files: unknown[] };
      validation: { valid: boolean; errorCount: number };
    };
    expect(body.project.id).toBe(PROJECT_ID);
    expect(body.project.hasSourceDocument).toBe(true);
    expect(body.project.rawSpecText).toBe("Original hospital spec text...");
    expect(body.bundle.projectSlug).toBe("careflow-clinic");
    expect(body.bundle.files.length).toBeGreaterThan(5);
    expect(body.validation.valid).toBe(true);
    expect(body.validation.errorCount).toBe(0);
  });

  it("GET /api/projects/[id]/document streams the original uploaded file with attachment headers", async () => {
    const blueprint = createBlueprintFromPreset({
      projectName: "Clinic Spec",
      tagline: "Clinic app",
      overview: "Clinic overview",
      presetId: "nextjs-supabase",
      builderProfile: "first-time",
      agentTargets: ["t3-code"],
    });

    mockConvexQuery
      .mockResolvedValueOnce({
        id: PROJECT_ID,
        userId: USER_ID,
        name: blueprint.project.name,
        slug: blueprint.project.slug,
        stackSummary: "Next.js · Supabase",
        rawSpecText: "Spec text",
        sourceFileName: "My Spec (Final).md",
        sourceFileKey: "kg2storageid456",
        sourceFileSize: 21,
        blueprintJson: blueprint,
        createdAt: "2026-11-28T00:00:00.000Z",
        updatedAt: "2026-11-28T00:00:00.000Z",
      })
      .mockResolvedValueOnce("https://convex.cloud/storage/kg2storageid456");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("# Clinic Spec Content", {
          status: 200,
          headers: { "Content-Type": "text/markdown" },
        }),
      );

    const res = await projectDocumentGet(
      new Request(`http://localhost/api/projects/${PROJECT_ID}/document`),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="My-Spec-Final-.md"',
    );
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.text()).toBe("# Clinic Spec Content");
    fetchSpy.mockRestore();
  });

  it("DELETE /api/projects/[id] deletes the project via Convex", async () => {
    mockConvexMutation.mockResolvedValueOnce({ deleted: true });

    const res = await projectDelete(
      new Request(`http://localhost/api/projects/${PROJECT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );

    expect(res.status).toBe(200);
    expect(mockConvexMutation).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ userId: USER_ID, projectId: PROJECT_ID }),
    );
  });

  it("sanitizes storage filenames and builds concise stack summaries", () => {
    expect(sanitizeStorageFileName("../../Hospital PRD (v2).docx")).toBe(
      "Hospital-PRD-v2-.docx",
    );
    const bp = createBlueprintFromPreset({
      projectName: "Ledger API",
      tagline: "Headless billing",
      overview: "Billing service",
      presetId: "python-fastapi",
      builderProfile: "experienced",
      agentTargets: ["codex"],
    });
    expect(buildStackSummary(bp)).toContain("FastAPI");
  });
});
