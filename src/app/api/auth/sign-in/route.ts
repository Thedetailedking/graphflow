import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  authenticateUserWithEmailPassword,
  getRequestOrigin,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email."),
  password: z.string().min(1, "Please enter your password."),
});

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const parsed = signInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please enter your email and password.",
        },
        { status: 400 },
      );
    }

    const { email, password } = parsed.data;
    const result = await authenticateUserWithEmailPassword({ email, password });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, needsVerification: false },
        { status: 401 },
      );
    }

    const origin = getRequestOrigin(request);
    const response = NextResponse.json(
      {
        authenticated: true,
        onboardingCompleted: Boolean(result.profile?.onboarding_completed),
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
            : "Could not sign in right now.",
      },
      { status: 500 },
    );
  }
}
