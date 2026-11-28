import { NextResponse } from "next/server";
import { z } from "zod";
import { aiProviderIdSchema } from "@/ai/providers";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";
import {
  listMaskedUserApiKeys,
  upsertUserApiKey,
} from "@/lib/insforge/vault";

export const runtime = "nodejs";

const saveKeySchema = z.object({
  provider: aiProviderIdSchema,
  apiKey: z.string().trim().min(8, "Please enter a valid API key."),
  preferredModel: z.string().trim().max(120).optional().nullable(),
});

export async function GET() {
  try {
    const session = await requireAuthSession();
    const keys = await listMaskedUserApiKeys(session.user.id);
    return NextResponse.json({ keys }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not load saved API keys." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAuthSession();
    const body: unknown = await request.json();
    const parsed = saveKeySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please provide a valid provider and API key.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const saved = await upsertUserApiKey({
      userId: session.user.id,
      provider: parsed.data.provider,
      apiKey: parsed.data.apiKey,
      preferredModel: parsed.data.preferredModel ?? null,
    });

    return NextResponse.json({ key: saved }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save API key.",
      },
      { status: 500 },
    );
  }
}
