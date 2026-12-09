import { NextResponse, type NextRequest } from "next/server";
import { getRequestOrigin } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  return NextResponse.redirect(
    new URL("/sign-in?error=oauth_unavailable", origin),
  );
}
