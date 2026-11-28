import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
  syncUserProfileAndLead,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const verifySchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  otp: z
    .string()
    .trim()
    .min(4, "Please enter the verification code from your email.")
    .max(12),
  fullName: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(32).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please enter a valid email and verification code.",
        },
        { status: 400 },
      );
    }

    const { email, otp, fullName, phone } = parsed.data;
    const cookieCarrier = NextResponse.json({ ok: true });

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
      requestCookies: request.cookies,
      responseCookies: cookieCarrier.cookies,
    });

    const { data, error } = await auth.verifyEmail({ email, otp });
    if (error || !data?.user) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Invalid or expired verification code. Please try again.",
        },
        { status: 400 },
      );
    }

    const profile = await syncUserProfileAndLead({
      userId: data.user.id,
      fullName:
        fullName ||
        (typeof data.user.profile?.name === "string"
          ? data.user.profile.name
          : email.split("@")[0] || "Builder"),
      email,
      phone,
      source: "email-verified-signup",
    });

    const finalResponse = NextResponse.json(
      {
        authenticated: true,
        user: data.user,
        profile,
      },
      { status: 200 },
    );

    for (const cookie of cookieCarrier.cookies.getAll()) {
      finalResponse.cookies.set(cookie);
    }

    return finalResponse;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not verify email right now.",
      },
      { status: 500 },
    );
  }
}
