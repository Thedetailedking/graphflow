import { createAuthActions } from "@insforge/sdk/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getInsForgeBaseUrl } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ signedOut: true }, { status: 200 });

  try {
    const auth = createAuthActions({
      baseUrl: getInsForgeBaseUrl(),
      requestCookies: request.cookies,
      responseCookies: response.cookies,
    });
    await auth.signOut();
  } catch {
    // Still return signedOut so client clears local state cleanly
  }

  return response;
}
