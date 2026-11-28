import { createClient } from "@insforge/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
});

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Please enter a valid email.",
        },
        { status: 400 },
      );
    }

    const client = createClient({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
    });
    const { error } = await client.auth.sendResetPasswordEmail({
      email: parsed.data.email,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Could not send password reset code." },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        sent: true,
        message: "If an account exists for that email, a reset code was sent.",
      },
      { status: 200 },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not send password reset code right now.",
      },
      { status: 500 },
    );
  }
}
