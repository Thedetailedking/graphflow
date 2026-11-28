import { NextResponse } from "next/server";
import { renderProjectBundle, validateGeneratedBundle } from "@/engine";
import {
  deleteUserProject,
  getUserProjectById,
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

    if (!project) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    const bundle = renderProjectBundle(project.blueprint);
    const validation = validateGeneratedBundle(bundle);

    return NextResponse.json(
      {
        project: {
          id: project.id,
          name: project.name,
          slug: project.slug,
          stackSummary: project.stackSummary,
          rawSpecText: project.rawSpecText,
          sourceFileName: project.sourceFileName,
          sourceFileSize: project.sourceFileSize,
          hasSourceDocument: Boolean(project.sourceFileKey),
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
        },
        blueprint: project.blueprint,
        bundle,
        validation,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not load project." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAuthSession();
    const { id } = await context.params;
    const deleted = await deleteUserProject(session.user.id, id);

    if (!deleted) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({ deleted: true, id }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not delete project." },
      { status: 500 },
    );
  }
}
