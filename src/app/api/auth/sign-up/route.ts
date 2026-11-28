import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
  syncUserProfileAndLead,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(32)
    .refine(
      (v) => v.replace(/\D/g, "").length >= 7,
      "Please enter a phone number with at least 7 digits.",
    ),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters.")
    .max(128),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = signUpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Please check your details.",
        },
        { status: 400 },
      );
    }

    const { fullName, email, phone, password } = parsed.data;
    const response = NextResponse.json({ ok: true });

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
      requestCookies: request.cookies,
      responseCookies: response.cookies,
    });

    const { data, error } = await auth.signUp({
      email,
      password,
      name: fullName,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message || "Could not create account." },
        { status: 400 },
      );
    }

    await syncUserProfileAndLead({
      userId: data?.user?.id ?? null,
      fullName,
      email,
      phone,
      source: "account-signup",
    });

    const needsVerification = Boolean(
      data?.requireEmailVerification ?? !data?.user?.emailVerified,
    );

    const finalResponse = NextResponse.json(
      {
        authenticated: !needsVerification,
        needsVerification,
        email,
        user: data?.user ?? null,
      },
      { status: 200 },
    );

    for (const cookie of response.cookies.getAll()) {
      finalResponse.cookies.set(cookie);
    }

    return finalResponse;
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not complete sign-up right now.",
      },
      { status: 500 },
    );
  }
}
