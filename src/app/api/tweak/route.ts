import { NextResponse } from "next/server";
import { z } from "zod";
import {
  byokCredentialsSchema,
  sanitizeAiError,
  tweakProjectBlueprint,
} from "@/ai";
import { projectBlueprintSchema } from "@/domain";

export const runtime = "nodejs";
export const maxDuration = 60;

const tweakRequestSchema = z.object({
  credentials: byokCredentialsSchema,
  currentBlueprint: projectBlueprintSchema,
  tweakRequest: z
    .string()
    .trim()
    .min(3, "Please describe the change you want to make."),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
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

    rawApiKey = parsed.data.credentials.apiKey;

    const result = await tweakProjectBlueprint({
      credentials: parsed.data.credentials,
      currentBlueprint: parsed.data.currentBlueprint,
      tweakRequest: parsed.data.tweakRequest,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizeAiError(error, rawApiKey) },
      { status: 502 },
    );
  }
}
