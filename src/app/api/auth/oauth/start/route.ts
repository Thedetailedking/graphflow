import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getInsForgeBaseUrl } from "@/lib/insforge/server";

export const runtime = "nodejs";

const OAUTH_VERIFIER_COOKIE = "gf_oauth_verifier";

export async function GET(request: NextRequest) {
  const providerParam = request.nextUrl.searchParams.get("provider");
  if (providerParam !== "google" && providerParam !== "github") {
    return NextResponse.redirect(
      new URL("/sign-in?error=unsupported_provider", request.url),
    );
  }

  try {
    const callbackUrl = new URL("/api/auth/oauth/callback", request.url);
    const cookieCarrier = NextResponse.next();

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      requestCookies: request.cookies,
      responseCookies: cookieCarrier.cookies,
    });

    const { data, error } = await auth.signInWithOAuth({
      provider: providerParam,
      redirectTo: callbackUrl.toString(),
      skipBrowserRedirect: true,
    });

    if (error || !data?.url) {
      return NextResponse.redirect(
        new URL("/sign-in?error=oauth_start_failed", request.url),
      );
    }

    const redirectResponse = NextResponse.redirect(data.url);
    const maybeVerifier =
      "codeVerifier" in data && typeof data.codeVerifier === "string"
        ? data.codeVerifier
        : null;

    if (maybeVerifier) {
      redirectResponse.cookies.set(OAUTH_VERIFIER_COOKIE, maybeVerifier, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 600,
      });
    }

    return redirectResponse;
  } catch {
    return NextResponse.redirect(
      new URL("/sign-in?error=oauth_unavailable", request.url),
    );
  }
}
