import { NextResponse } from "next/server";
import { aiProviderIdSchema } from "@/ai/providers";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";
import { deleteUserApiKey } from "@/lib/insforge/vault";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  try {
    const session = await requireAuthSession();
    const { provider } = await context.params;
    const parsed = aiProviderIdSchema.safeParse(provider);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Unsupported AI provider." },
        { status: 400 },
      );
    }

    await deleteUserApiKey(session.user.id, parsed.data);
    return NextResponse.json({ deleted: true, provider: parsed.data }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not delete saved API key." },
      { status: 500 },
    );
  }
}
