import { createAuthActions } from "@insforge/sdk/ssr";
import {
  DEFAULT_ACCESS_TOKEN_COOKIE,
  DEFAULT_REFRESH_TOKEN_COOKIE,
} from "@insforge/sdk/ssr/middleware";
import { NextResponse, type NextRequest } from "next/server";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ signedOut: true }, { status: 200 });

  try {
    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      anonKey: getInsForgeAnonKey(),
      requestCookies: request.cookies,
      responseCookies: response.cookies,
    });
    await auth.signOut();
  } catch {
    // Upstream token may already be expired; still wipe cookies below
  } finally {
    response.cookies.delete(DEFAULT_ACCESS_TOKEN_COOKIE);
    response.cookies.delete(DEFAULT_REFRESH_TOKEN_COOKIE);
    response.cookies.delete("gf_oauth_verifier");
  }

  return response;
}
