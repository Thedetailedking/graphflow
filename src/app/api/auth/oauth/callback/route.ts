import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getInsForgeBaseUrl,
  syncUserProfileAndLead,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const OAUTH_VERIFIER_COOKIE = "gf_oauth_verifier";

export async function GET(request: NextRequest) {
  const code =
    request.nextUrl.searchParams.get("insforge_code") ??
    request.nextUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(
      new URL("/sign-in?error=missing_oauth_code", request.url),
    );
  }

  try {
    const codeVerifier = request.cookies.get(OAUTH_VERIFIER_COOKIE)?.value;
    const cookieCarrier = NextResponse.next();

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      requestCookies: request.cookies,
      responseCookies: cookieCarrier.cookies,
    });

    const { data, error } = await auth.exchangeOAuthCode(code, codeVerifier);
    if (error || !data?.user) {
      return NextResponse.redirect(
        new URL("/sign-in?error=oauth_exchange_failed", request.url),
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
    });

    const needsPhone =
      !profile?.phone || profile.phone === "pending" || profile.phone.length < 7;
    const destination = needsPhone ? "/complete-profile" : "/dashboard";

    const redirectResponse = NextResponse.redirect(
      new URL(destination, request.url),
    );

    for (const cookie of cookieCarrier.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    redirectResponse.cookies.delete(OAUTH_VERIFIER_COOKIE);

    return redirectResponse;
  } catch {
    return NextResponse.redirect(
      new URL("/sign-in?error=oauth_callback_error", request.url),
    );
  }
}
