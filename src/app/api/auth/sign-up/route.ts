import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getRequestOrigin,
  registerUserWithEmailPassword,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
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
    const result = await registerUserWithEmailPassword({
      fullName,
      email,
      phone,
      password,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    const origin = getRequestOrigin(request);
    const response = NextResponse.json(
      {
        authenticated: true,
        needsVerification: false,
        email,
        user: result.user,
        profile: result.profile,
      },
      { status: 200 },
    );

    response.cookies.set(SESSION_COOKIE_NAME, result.sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });

    return response;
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
