import { NextResponse } from "next/server";
import { extractSpecFromBuffer, SpecIngestionError } from "@/ingest";
import { uploadUserSpecDocument } from "@/lib/insforge/projects";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await requireAuthSession();

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a .docx, .pdf, .md, or .txt file." },
        { status: 400 },
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const extracted = await extractSpecFromBuffer(file.name, buffer);

    let storageKey: string | null = null;
    try {
      const uploaded = await uploadUserSpecDocument({
        userId: session.user.id,
        fileName: file.name,
        bytes: buffer,
        mimeType: file.type || undefined,
      });
      storageKey = uploaded.storageKey;
    } catch {
      // Non-fatal: text extraction still succeeds even if document archiving is unavailable
      storageKey = null;
    }

    return NextResponse.json(
      {
        ...extracted,
        storageKey,
        fileSize: buffer.byteLength,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof SpecIngestionError) {
      const status = error.code === "FILE_TOO_LARGE" ? 413 : 400;
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status },
      );
    }

    return NextResponse.json(
      { error: "Could not process the uploaded specification file." },
      { status: 500 },
    );
  }
}
