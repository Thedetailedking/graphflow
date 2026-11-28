import { NextResponse } from "next/server";
import { z } from "zod";
import { getInsForgeServerClient } from "@/lib/insforge/server";

export const runtime = "nodejs";

const resendSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 },
      );
    }

    const client = await getInsForgeServerClient();
    const { error } = await client.auth.resendVerificationEmail({
      email: parsed.data.email,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Could not resend verification code." },
        { status: 400 },
      );
    }

    return NextResponse.json({ sent: true }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Could not resend verification code right now." },
      { status: 500 },
    );
  }
}
