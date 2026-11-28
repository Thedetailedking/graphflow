import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
  getRequestOrigin,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const OAUTH_VERIFIER_COOKIE = "gf_oauth_verifier";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  const providerParam = request.nextUrl.searchParams.get("provider");
  if (providerParam !== "google" && providerParam !== "github") {
    return NextResponse.redirect(
      new URL("/sign-in?error=unsupported_provider", origin),
    );
  }

  try {
    const callbackUrl = new URL("/api/auth/oauth/callback", origin);
    const cookieCarrier = NextResponse.next();

    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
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
        new URL("/sign-in?error=oauth_start_failed", origin),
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
        secure: origin.startsWith("https://"),
        path: "/",
        maxAge: 600,
      });
    }

    return redirectResponse;
  } catch {
    return NextResponse.redirect(
      new URL("/sign-in?error=oauth_unavailable", origin),
    );
  }
}
