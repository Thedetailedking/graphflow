import { NextResponse } from "next/server";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST() {
  const session = await getCurrentAuthSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json(
    { authenticated: true, user: session.user, profile: session.profile },
    { status: 200 },
  );
}
