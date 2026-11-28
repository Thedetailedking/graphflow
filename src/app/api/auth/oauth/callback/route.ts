import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
  getRequestOrigin,
  needsPhoneCompletion,
  syncUserProfileAndLead,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const OAUTH_VERIFIER_COOKIE = "gf_oauth_verifier";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const code =
    request.nextUrl.searchParams.get("insforge_code") ??
    request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(
      new URL("/sign-in?error=missing_oauth_code", origin),
    );
  }

  try {
    const codeVerifier = request.cookies.get(OAUTH_VERIFIER_COOKIE)?.value;
    const cookieCarrier = NextResponse.next();

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
      requestCookies: request.cookies,
      responseCookies: cookieCarrier.cookies,
    });

    const { data, error } = await auth.exchangeOAuthCode(code, codeVerifier);
    if (error || !data?.user) {
      return NextResponse.redirect(
        new URL("/sign-in?error=oauth_exchange_failed", origin),
      );
    }

    const profile = await syncUserProfileAndLead({
      userId: data.user.id,
      fullName:
        typeof data.user.profile?.name === "string"
          ? data.user.profile.name
          : data.user.email.split("@")[0] || "Builder",
      email: data.user.email,
      source: "oauth-signup",
      preserveExistingName: true,
    });

    const destination = needsPhoneCompletion(profile)
      ? "/complete-profile"
      : profile?.onboarding_completed
        ? "/dashboard"
        : "/new";

    const redirectResponse = NextResponse.redirect(
      new URL(destination, origin),
    );

    for (const cookie of cookieCarrier.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    redirectResponse.cookies.delete(OAUTH_VERIFIER_COOKIE);

    return redirectResponse;
  } catch {
    return NextResponse.redirect(
      new URL("/sign-in?error=oauth_callback_error", origin),
    );
  }
}
