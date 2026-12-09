import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    { error: "Email verification is not required. You can sign in directly." },
    { status: 400 },
  );
}
