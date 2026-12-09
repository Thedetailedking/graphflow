import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRequireAuthSession } = vi.hoisted(() => ({
  mockRequireAuthSession: vi.fn(),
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

import { POST as leadsPost } from "@/app/api/leads/route";
import {
  leadSubmissionSchema,
  saveLeadSubmission,
} from "@/leads/lead-store";

describe("Lead Capture Schema, Storage Adapter & Route Handler", () => {
  beforeEach(() => {
    mockRequireAuthSession.mockResolvedValue({
      user: { id: "user-lead-1", email: "test@example.com" },
      profile: null,
    });
  });

  it("validates and normalizes fullName, email, and phone digits", () => {
    const parsed = leadSubmissionSchema.parse({
      fullName: "  Adaobi Okafor ",
      email: "  ADAOBI@Example.com ",
      phone: "+234 801 234 5678",
    });

    expect(parsed.fullName).toBe("Adaobi Okafor");
    expect(parsed.email).toBe("adaobi@example.com");
    expect(parsed.phone).toBe("+234 801 234 5678");

    expect(
      leadSubmissionSchema.safeParse({
        fullName: "A",
        email: "bad-email",
        phone: "123",
      }).success,
    ).toBe(false);
  });

  it("forwards leads cleanly to a configured webhook or falls back gracefully on local dev", async () => {
    const localRes = await saveLeadSubmission(
      {
        fullName: "Chidi Okonkwo",
        email: "chidi@example.com",
        phone: "+2348023456789",
      },
      { convexUrl: "", convexServerSecret: "", webhookUrl: "" },
    );
    expect(localRes.storage).toBe("local-dev-noop");

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    const webhookRes = await saveLeadSubmission(
      {
        fullName: "Chidi Okonkwo",
        email: "chidi@example.com",
        phone: "+2348023456789",
      },
      { convexUrl: "", convexServerSecret: "", webhookUrl: "https://hooks.example.com/leads" },
    );

    expect(webhookRes.storage).toBe("webhook");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    fetchSpy.mockRestore();
  });

  it("POST /api/leads requires authentication and validates payloads", async () => {
    const { UnauthorizedError } = await import("@/lib/insforge/server");
    mockRequireAuthSession.mockRejectedValueOnce(new UnauthorizedError());

    const unauthRes = await leadsPost(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Test User",
          email: "test@example.com",
          phone: "+1 555 234 5678",
        }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    const badRes = await leadsPost(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Test User",
          email: "not-an-email",
          phone: "123",
        }),
      }),
    );
    expect(badRes.status).toBe(400);

    const okRes = await leadsPost(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Test User",
          email: "test@example.com",
          phone: "+1 555 234 5678",
        }),
      }),
    );
    expect(okRes.status).toBe(200);
    const json = (await okRes.json()) as { saved: boolean };
    expect(json.saved).toBe(true);
  });
});
