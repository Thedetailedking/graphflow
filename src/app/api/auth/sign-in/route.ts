import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
  getUserProfileById,
  syncUserProfileAndLead,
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
    const cookieCarrier = NextResponse.json({ ok: true });

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
      requestCookies: request.cookies,
      responseCookies: cookieCarrier.cookies,
    });

    const { data, error } = await auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data?.user) {
      const msg = error?.message || "Invalid email or password.";
      const needsVerification = /verif/i.test(msg);
      return NextResponse.json(
        { error: msg, needsVerification },
        { status: 401 },
      );
    }

    let profile = await getUserProfileById(data.user.id);
    if (!profile) {
      profile = await syncUserProfileAndLead({
        userId: data.user.id,
        fullName:
          typeof data.user.profile?.name === "string"
            ? data.user.profile.name
            : email.split("@")[0] || "Builder",
        email: data.user.email,
        source: "account-signin",
        preserveExistingName: true,
      });
    }

    const finalResponse = NextResponse.json(
      {
        authenticated: true,
        onboardingCompleted: Boolean(profile?.onboarding_completed),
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
            : "Could not sign in right now.",
      },
      { status: 500 },
    );
  }
}
