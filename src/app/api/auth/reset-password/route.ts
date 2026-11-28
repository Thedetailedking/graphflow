import { createClient } from "@insforge/sdk";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const resetPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  code: z
    .string()
    .trim()
    .min(4, "Please enter the reset code sent to your email.")
    .max(64),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters.")
    .max(128),
});

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check your reset code and new password.",
        },
        { status: 400 },
      );
    }

    const { email, code, newPassword } = parsed.data;
    const client = createClient({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
    });

    const { data: exchangeData, error: exchangeError } =
      await client.auth.exchangeResetPasswordToken({
        email,
        code,
      });

    if (exchangeError || !exchangeData?.token) {
      return NextResponse.json(
        {
          error:
            exchangeError?.message ||
            "Invalid or expired reset code. Please request a new one.",
        },
        { status: 400 },
      );
    }

    const { error: resetError } = await client.auth.resetPassword({
      newPassword,
      otp: exchangeData.token,
    });

    if (resetError) {
      return NextResponse.json(
        { error: resetError.message || "Could not update your password." },
        { status: 400 },
      );
    }

    return NextResponse.json({ reset: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not reset your password right now.",
      },
      { status: 500 },
    );
  }
}
