import { NextResponse } from "next/server";
import { listUserProjects } from "@/lib/insforge/projects";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await requireAuthSession();
    const projects = await listUserProjects(session.user.id);
    return NextResponse.json({ projects }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not load your saved projects." },
      { status: 500 },
    );
  }
}
