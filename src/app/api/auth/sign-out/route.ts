import { NextResponse, type NextRequest } from "next/server";
import {
  revokeSessionByRawToken,
  SESSION_COOKIE_NAME,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ signedOut: true }, { status: 200 });

  try {
    const rawToken = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim();
    if (rawToken) {
      await revokeSessionByRawToken(rawToken);
    }
  } catch {
    // Still wipe cookies below even if session was already expired
  } finally {
    response.cookies.delete(SESSION_COOKIE_NAME);
    response.cookies.delete("gf_oauth_verifier");
  }

  return response;
}
