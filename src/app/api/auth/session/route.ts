import { NextResponse } from "next/server";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function GET() {
  const session = await getCurrentAuthSession();
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null, profile: null },
      { status: 200 },
    );
  }

  return NextResponse.json(
    {
      authenticated: true,
      user: session.user,
      profile: session.profile,
    },
    { status: 200 },
  );
}
