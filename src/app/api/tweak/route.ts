import { NextResponse } from "next/server";
import { z } from "zod";
import { sanitizeAiError, tweakProjectBlueprint } from "@/ai";
import { projectBlueprintSchema } from "@/domain";
import {
  getUserProjectById,
  updateUserProjectBlueprint,
} from "@/lib/insforge/projects";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";
import {
  credentialInputSchema,
  resolveUserAiCredentials,
  VaultKeyNotFoundError,
} from "@/lib/insforge/vault";

export const runtime = "nodejs";
export const maxDuration = 120;

const tweakRequestSchema = z.object({
  credentials: credentialInputSchema,
  currentBlueprint: projectBlueprintSchema,
  tweakRequest: z
    .string()
    .trim()
    .min(3, "Please describe the change you want to make."),
  projectId: z.string().trim().min(1).optional().nullable(),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
    const session = await requireAuthSession();
    const body: unknown = await request.json();
    const parsed = tweakRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid quick-tweak request payload.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const credentials = await resolveUserAiCredentials(
      session.user.id,
      parsed.data.credentials,
    );
    rawApiKey = credentials.apiKey;

    let rawSpecTextFallback: string | undefined;
    if (
      !parsed.data.currentBlueprint.sourceContext &&
      parsed.data.projectId
    ) {
      try {
        const existing = await getUserProjectById(
          session.user.id,
          parsed.data.projectId,
        );
        if (existing?.rawSpecText.trim()) {
          rawSpecTextFallback = existing.rawSpecText;
        }
      } catch {
        // Non-fatal fallback lookup
      }
    }

    const result = await tweakProjectBlueprint({
      credentials,
      currentBlueprint: parsed.data.currentBlueprint,
      tweakRequest: parsed.data.tweakRequest,
      rawSpecTextFallback,
    });

    let persistedProjectId: string | null = parsed.data.projectId ?? null;
    if (parsed.data.projectId) {
      try {
        const updated = await updateUserProjectBlueprint({
          userId: session.user.id,
          projectId: parsed.data.projectId,
          blueprint: result.blueprint,
        });
        persistedProjectId = updated?.id ?? persistedProjectId;
      } catch {
        // Non-fatal: still return tweaked result
      }
    }

    return NextResponse.json(
      {
        ...result,
        projectId: persistedProjectId,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof VaultKeyNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: sanitizeAiError(error, rawApiKey) },
      { status: 502 },
    );
  }
}
