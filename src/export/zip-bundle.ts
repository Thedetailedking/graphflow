import JSZip from "jszip";
import {
  validateGeneratedBundle,
  type GeneratedBundle,
  type ValidationReport,
} from "@/engine";

export class BundleExportError extends Error {
  constructor(
    message: string,
    public readonly report: ValidationReport,
  ) {
    super(message);
    this.name = "BundleExportError";
  }
}

export interface PackagedZip {
  fileName: string;
  rootFolder: string;
  bytes: Uint8Array;
  fileCount: number;
  validation: ValidationReport;
}

/**
 * Packages a GeneratedBundle into an in-memory ready-to-open `.zip` archive.
 * All files are nested under `<project-slug>/` so unzipping yields a clean
 * project root folder (including hidden `.agents/`, `.claude/`, `.graph/`, `.gitignore`).
 */
export async function packageBundleAsZip(
  bundle: GeneratedBundle,
): Promise<PackagedZip> {
  const validation = validateGeneratedBundle(bundle);
  if (!validation.valid) {
    throw new BundleExportError(
      `Cannot export ZIP: static validation failed with ${validation.errorCount} error(s).`,
      validation,
    );
  }

  const zip = new JSZip();
  const rootFolder = bundle.projectSlug;
  const folder = zip.folder(rootFolder);

  if (!folder) {
    throw new Error(`Failed to initialize root folder "${rootFolder}" in ZIP.`);
  }

  for (const file of bundle.files) {
    folder.file(file.path, file.content);
  }

  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    fileName: `${rootFolder}.zip`,
    rootFolder,
    bytes,
    fileCount: bundle.files.length,
    validation,
  };
}
