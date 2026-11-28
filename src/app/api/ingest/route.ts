import { NextResponse } from "next/server";
import { extractSpecFromBuffer, SpecIngestionError } from "@/ingest";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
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

    return NextResponse.json(extracted, { status: 200 });
  } catch (error) {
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
