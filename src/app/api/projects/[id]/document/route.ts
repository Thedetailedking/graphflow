import { NextResponse } from "next/server";
import {
  downloadUserSpecDocument,
  getUserProjectById,
  sanitizeStorageFileName,
} from "@/lib/insforge/projects";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAuthSession();
    const { id } = await context.params;
    const project = await getUserProjectById(session.user.id, id);

    if (!project || !project.sourceFileKey) {
      return NextResponse.json(
        { error: "No uploaded source document found for this project." },
        { status: 404 },
      );
    }

    const file = await downloadUserSpecDocument(project.sourceFileKey);
    if (!file) {
      return NextResponse.json(
        { error: "The stored document could not be downloaded." },
        { status: 404 },
      );
    }

    const downloadName = sanitizeStorageFileName(
      project.sourceFileName || `${project.slug}-spec.txt`,
    );

    return new NextResponse(Buffer.from(file.bytes), {
      status: 200,
      headers: {
        "Content-Type": file.contentType,
        "Content-Disposition": `attachment; filename="${downloadName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not download source document." },
      { status: 500 },
    );
  }
}
