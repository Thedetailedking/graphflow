import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBlueprintFromPreset } from "@/domain";
import { encryptApiKey } from "@/lib/crypto-vault";

const TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const {
  mockRequireAuthSession,
  mockAdminDbFrom,
  mockAdminStorageFrom,
} = vi.hoisted(() => ({
  mockRequireAuthSession: vi.fn(),
  mockAdminDbFrom: vi.fn(),
  mockAdminStorageFrom: vi.fn(),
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
    getInsForgeAdminClient: () => ({
      database: {
        from: mockAdminDbFrom,
      },
      storage: {
        from: mockAdminStorageFrom,
      },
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
import {
  buildStackSummary,
  sanitizeStorageFileName,
} from "@/lib/insforge/projects";
import {
  resolveUserAiCredentials,
  VaultKeyNotFoundError,
} from "@/lib/insforge/vault";

const USER_ID = "11111111-2222-4333-8444-555555555555";
const PROJECT_ID = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

describe("Phase 3 — Encrypted API Key Vault & Saved Projects API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.KEY_ENCRYPTION_SECRET = TEST_SECRET;
    mockRequireAuthSession.mockResolvedValue({
      user: { id: USER_ID, email: "builder@example.com" },
      profile: null,
    });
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
            body: JSON.stringify({ provider: "google", apiKey: "AIzaSyTestKey12345" }),
          }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await keyDelete(new Request("http://localhost/api/keys/google", { method: "DELETE" }), {
          params: Promise.resolve({ provider: "google" }),
        })
      ).status,
    ).toBe(401);
    expect((await projectsGet()).status).toBe(401);
    expect(
      (
        await projectGet(new Request(`http://localhost/api/projects/${PROJECT_ID}`), {
          params: Promise.resolve({ id: PROJECT_ID }),
        })
      ).status,
    ).toBe(401);
  });

  it("POST /api/keys encrypts the key before upsert and never leaks plaintext or ciphertext in response", async () => {
    let insertedPayload: Record<string, unknown>[] = [];
    mockAdminDbFrom.mockReturnValue({
      upsert: (rows: Record<string, unknown>[]) => {
        insertedPayload = rows;
        return {
          select: () => ({
            maybeSingle: async () => ({
              data: {
                provider: rows[0]?.provider,
                key_hint: rows[0]?.key_hint,
                preferred_model: rows[0]?.preferred_model,
                updated_at: rows[0]?.updated_at,
              },
              error: null,
            }),
          }),
        };
      },
    });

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
      key: { provider: string; keyHint: string; preferredModel: string | null };
    };
    const serialized = JSON.stringify(json);
    expect(serialized).not.toContain(rawSecret);
    expect(serialized).not.toContain("encrypted_key");
    expect(json.key.provider).toBe("groq");
    expect(json.key.keyHint).toBe("gsk_••••8877");
    expect(json.key.preferredModel).toBe("llama-3.3-70b-versatile");

    // Verify ciphertext stored in DB is not plaintext
    expect(insertedPayload[0]?.encrypted_key).toBeTruthy();
    expect(insertedPayload[0]?.encrypted_key).not.toBe(rawSecret);
    expect(insertedPayload[0]?.iv).toBeTruthy();
    expect(insertedPayload[0]?.auth_tag).toBeTruthy();
  });

  it("DELETE /api/keys/[provider] validates provider and deletes saved key", async () => {
    const badRes = await keyDelete(
      new Request("http://localhost/api/keys/invalid", { method: "DELETE" }),
      { params: Promise.resolve({ provider: "invalid" }) },
    );
    expect(badRes.status).toBe(400);

    const eqProvider = vi.fn().mockResolvedValue({ error: null });
    const eqUser = vi.fn().mockReturnValue({ eq: eqProvider });
    mockAdminDbFrom.mockReturnValue({
      delete: () => ({ eq: eqUser }),
    });

    const okRes = await keyDelete(
      new Request("http://localhost/api/keys/openai", { method: "DELETE" }),
      { params: Promise.resolve({ provider: "openai" }) },
    );
    expect(okRes.status).toBe(200);
    expect(eqUser).toHaveBeenCalledWith("user_id", USER_ID);
    expect(eqProvider).toHaveBeenCalledWith("provider", "openai");
  });

  it("resolveUserAiCredentials decrypts saved keys in memory and handles missing keys cleanly", async () => {
    const rawKey = "sk-ant-api03-vault-test-key-4321";
    const encrypted = encryptApiKey(rawKey, TEST_SECRET);

    mockAdminDbFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                provider: "anthropic",
                encrypted_key: encrypted.encryptedKey,
                iv: encrypted.iv,
                auth_tag: encrypted.authTag,
                key_hint: encrypted.keyHint,
                preferred_model: "claude-sonnet-4-20250514",
                updated_at: "2026-11-28T00:00:00.000Z",
              },
              error: null,
            }),
          }),
        }),
      }),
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

    // Session-only passthrough never queries DB
    mockAdminDbFrom.mockClear();
    const sessionResolved = await resolveUserAiCredentials(USER_ID, {
      provider: "openai",
      apiKey: "sk-session-only-9876",
    });
    expect(sessionResolved.apiKey).toBe("sk-session-only-9876");
    expect(mockAdminDbFrom).not.toHaveBeenCalled();

    // Missing saved key throws VaultKeyNotFoundError
    mockAdminDbFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    });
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

    mockAdminDbFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: PROJECT_ID,
                user_id: USER_ID,
                name: blueprint.project.name,
                slug: blueprint.project.slug,
                stack_summary: buildStackSummary(blueprint),
                raw_spec_text: "Original hospital spec text...",
                source_file_name: "careflow-spec.pdf",
                source_file_key: `${USER_ID}/abc-careflow-spec.pdf`,
                source_file_size: 4096,
                blueprint_json: blueprint,
                created_at: "2026-11-28T00:00:00.000Z",
                updated_at: "2026-11-28T00:00:00.000Z",
              },
              error: null,
            }),
          }),
        }),
      }),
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

    mockAdminDbFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: PROJECT_ID,
                user_id: USER_ID,
                name: blueprint.project.name,
                slug: blueprint.project.slug,
                stack_summary: "Next.js · Supabase",
                raw_spec_text: "Spec text",
                source_file_name: "My Spec (Final).md",
                source_file_key: `${USER_ID}/123-My-Spec-Final.md`,
                source_file_size: 21,
                blueprint_json: blueprint,
                created_at: "2026-11-28T00:00:00.000Z",
                updated_at: "2026-11-28T00:00:00.000Z",
              },
              error: null,
            }),
          }),
        }),
      }),
    });

    mockAdminStorageFrom.mockReturnValue({
      download: async () => ({
        data: new Blob(["# Clinic Spec Content"], { type: "text/markdown" }),
        error: null,
      }),
    });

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
  });

  it("DELETE /api/projects/[id] removes both the DB row and stored source document", async () => {
    const removeSpy = vi.fn().mockResolvedValue({ data: { message: "ok" }, error: null });
    mockAdminStorageFrom.mockReturnValue({ remove: removeSpy });

    mockAdminDbFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: PROJECT_ID,
                source_file_key: `${USER_ID}/file-spec.pdf`,
              },
              error: null,
            }),
          }),
        }),
      }),
      delete: () => ({
        eq: () => ({
          eq: async () => ({ error: null }),
        }),
      }),
    }));

    const res = await projectDelete(
      new Request(`http://localhost/api/projects/${PROJECT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: PROJECT_ID }) },
    );

    expect(res.status).toBe(200);
    expect(removeSpy).toHaveBeenCalledWith(`${USER_ID}/file-spec.pdf`);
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
