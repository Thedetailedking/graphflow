import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Password reset emails are not enabled yet. Please contact support or create a new account.",
    },
    { status: 400 },
  );
}
