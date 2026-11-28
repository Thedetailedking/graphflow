import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { saveLeadSubmission } from "@/leads/lead-store";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireAuthSession();
    const body: unknown = await request.json();
    const result = await saveLeadSubmission(body);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof ZodError) {
      const firstIssue = error.issues[0]?.message ?? "Please check your details.";
      return NextResponse.json(
        { error: firstIssue, details: error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not complete registration right now. Please try again.",
      },
      { status: 500 },
    );
  }
}
