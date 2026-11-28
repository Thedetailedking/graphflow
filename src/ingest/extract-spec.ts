import mammoth from "mammoth";
import { extractText } from "unpdf";

export const SUPPORTED_SPEC_EXTENSIONS = [".txt", ".md", ".docx", ".pdf"] as const;
export type SupportedSpecExtension = (typeof SUPPORTED_SPEC_EXTENSIONS)[number];

export const MAX_SPEC_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface ExtractedSpec {
  fileName: string;
  extension: SupportedSpecExtension;
  text: string;
  characterCount: number;
  wordCount: number;
}

export class SpecIngestionError extends Error {
  constructor(
    public readonly code:
      | "UNSUPPORTED_FORMAT"
      | "FILE_TOO_LARGE"
      | "EMPTY_CONTENT"
      | "PARSE_FAILED",
    message: string,
  ) {
    super(message);
    this.name = "SpecIngestionError";
  }
}

export function detectSpecExtension(
  fileName: string,
): SupportedSpecExtension | null {
  const lower = fileName.trim().toLowerCase();
  for (const ext of SUPPORTED_SPEC_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return ext;
    }
  }
  return null;
}

export function normalizeSpecText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export async function extractSpecFromBuffer(
  fileName: string,
  data: Uint8Array,
): Promise<ExtractedSpec> {
  if (data.byteLength > MAX_SPEC_FILE_BYTES) {
    throw new SpecIngestionError(
      "FILE_TOO_LARGE",
      `File exceeds the 5 MB limit (${(data.byteLength / (1024 * 1024)).toFixed(2)} MB).`,
    );
  }

  const extension = detectSpecExtension(fileName);
  if (!extension) {
    throw new SpecIngestionError(
      "UNSUPPORTED_FORMAT",
      `Unsupported file format for "${fileName}". Please upload a .docx, .pdf, .md, or .txt file.`,
    );
  }

  let rawText = "";
  try {
    if (extension === ".txt" || extension === ".md") {
      rawText = new TextDecoder("utf-8").decode(data);
    } else if (extension === ".docx") {
      const result = await mammoth.extractRawText({
        buffer: Buffer.from(data),
      });
      rawText = result.value;
    } else if (extension === ".pdf") {
      const pdfCopy = new Uint8Array(data);
      const result = await extractText(pdfCopy, { mergePages: true });
      rawText = Array.isArray(result.text)
        ? result.text.join("\n\n")
        : result.text;
    }
  } catch (error) {
    throw new SpecIngestionError(
      "PARSE_FAILED",
      `Could not extract text from "${fileName}": ${
        error instanceof Error ? error.message : "unknown parsing error"
      }`,
    );
  }

  const text = normalizeSpecText(rawText);
  if (!text) {
    throw new SpecIngestionError(
      "EMPTY_CONTENT",
      `No readable text was found in "${fileName}".`,
    );
  }

  return {
    fileName,
    extension,
    text,
    characterCount: text.length,
    wordCount: countWords(text),
  };
}
