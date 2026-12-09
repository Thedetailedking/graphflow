import "server-only";

import { projectBlueprintSchema, type ProjectBlueprint } from "@/domain";
import {
  getConvexHttpClient,
  getConvexServerSecret,
} from "@/lib/convex/client";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

export const SPEC_DOCUMENTS_BUCKET = "spec-documents";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ProjectSummary {
  id: string;
  name: string;
  slug: string;
  stackSummary: string;
  sourceFileName: string | null;
  sourceFileSize: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord extends ProjectSummary {
  userId: string;
  rawSpecText: string;
  sourceFileKey: string | null;
  blueprint: ProjectBlueprint;
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function sanitizeStorageFileName(fileName: string): string {
  const base = fileName.trim().split(/[/\\]/).pop() || "spec.txt";
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned.slice(0, 120) || "spec.txt";
}

export function buildStackSummary(blueprint: ProjectBlueprint): string {
  const parts = [
    blueprint.stack.framework,
    blueprint.stack.database,
    blueprint.stack.hasUi ? blueprint.stack.styling : undefined,
  ]
    .map((item) => item?.trim())
    .filter((item): item is string => Boolean(item));

  const unique: string[] = [];
  for (const part of parts) {
    if (!unique.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      unique.push(part);
    }
  }

  return unique.slice(0, 3).join(" · ") || blueprint.stack.language;
}

/**
 * Uploads an original spec document (.docx, .pdf, .md, .txt) to Convex File Storage.
 */
export async function uploadUserSpecDocument(params: {
  userId: string;
  fileName: string;
  bytes: Uint8Array;
  mimeType?: string;
}): Promise<{ storageKey: string; fileName: string; fileSize: number }> {
  const client = getConvexHttpClient();
  const safeName = sanitizeStorageFileName(params.fileName);
  const uploadUrl = await client.mutation(api.backend.generateSpecUploadUrl, {
    serverSecret: getConvexServerSecret(),
  });

  const uploadRes = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Type": params.mimeType || "application/octet-stream",
    },
    body: Buffer.from(params.bytes),
  });

  if (!uploadRes.ok) {
    throw new Error("Could not store uploaded spec document.");
  }

  const uploaded = (await uploadRes.json()) as { storageId?: string };
  if (!uploaded.storageId) {
    throw new Error("Could not store uploaded spec document.");
  }

  return {
    storageKey: uploaded.storageId,
    fileName: params.fileName.trim() || safeName,
    fileSize: params.bytes.byteLength,
  };
}

export async function downloadUserSpecDocument(
  storageKey: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const client = getConvexHttpClient();
  const url = await client.query(api.backend.getSpecFileUrl, {
    serverSecret: getConvexServerSecret(),
    storageId: storageKey,
  });

  if (!url) {
    return null;
  }

  const response = await fetch(url);
  if (!response.ok) {
    return null;
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    bytes: new Uint8Array(arrayBuffer),
    contentType:
      response.headers.get("content-type") || "application/octet-stream",
  };
}

export async function deleteUserSpecDocument(storageKey: string): Promise<void> {
  const client = getConvexHttpClient();
  await client.mutation(api.backend.deleteSpecFile, {
    serverSecret: getConvexServerSecret(),
    storageId: storageKey,
  });
}

export async function listUserProjects(
  userId: string,
): Promise<ProjectSummary[]> {
  try {
    const client = getConvexHttpClient();
    const rows = await client.query(api.backend.listUserProjects, {
      serverSecret: getConvexServerSecret(),
      userId: userId as Id<"users">,
    });
    return rows;
  } catch {
    return [];
  }
}

export async function getUserProjectById(
  userId: string,
  projectId: string,
): Promise<ProjectRecord | null> {
  if (!projectId.trim()) {
    return null;
  }

  try {
    const client = getConvexHttpClient();
    const row = await client.query(api.backend.getUserProjectById, {
      serverSecret: getConvexServerSecret(),
      userId: userId as Id<"users">,
      projectId: projectId.trim(),
    });
    if (!row) {
      return null;
    }

    const blueprint = projectBlueprintSchema.parse(row.blueprintJson);
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      slug: row.slug,
      stackSummary: row.stackSummary,
      rawSpecText: row.rawSpecText,
      sourceFileName: row.sourceFileName,
      sourceFileKey: row.sourceFileKey,
      sourceFileSize: row.sourceFileSize,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      blueprint,
    };
  } catch {
    return null;
  }
}

export async function createUserProject(params: {
  userId: string;
  blueprint: ProjectBlueprint;
  rawSpecText: string;
  sourceFileName?: string | null;
  sourceFileKey?: string | null;
  sourceFileSize?: number | null;
}): Promise<ProjectRecord> {
  const client = getConvexHttpClient();
  const row = await client.mutation(api.backend.createUserProject, {
    serverSecret: getConvexServerSecret(),
    userId: params.userId as Id<"users">,
    name: params.blueprint.project.name,
    slug: params.blueprint.project.slug,
    stackSummary: buildStackSummary(params.blueprint),
    rawSpecText: params.rawSpecText,
    ...(params.sourceFileName?.trim()
      ? { sourceFileName: params.sourceFileName.trim() }
      : {}),
    ...(params.sourceFileKey?.trim()
      ? { sourceFileKey: params.sourceFileKey.trim() }
      : {}),
    ...(typeof params.sourceFileSize === "number"
      ? { sourceFileSize: params.sourceFileSize }
      : {}),
    blueprintJson: params.blueprint,
  });

  const blueprint = projectBlueprintSchema.parse(row.blueprintJson);
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    slug: row.slug,
    stackSummary: row.stackSummary,
    rawSpecText: row.rawSpecText,
    sourceFileName: row.sourceFileName,
    sourceFileKey: row.sourceFileKey,
    sourceFileSize: row.sourceFileSize,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    blueprint,
  };
}

export async function updateUserProjectBlueprint(params: {
  userId: string;
  projectId: string;
  blueprint: ProjectBlueprint;
}): Promise<ProjectRecord | null> {
  if (!params.projectId.trim()) {
    return null;
  }

  const client = getConvexHttpClient();
  const row = await client.mutation(api.backend.updateUserProjectBlueprint, {
    serverSecret: getConvexServerSecret(),
    userId: params.userId as Id<"users">,
    projectId: params.projectId.trim(),
    name: params.blueprint.project.name,
    slug: params.blueprint.project.slug,
    stackSummary: buildStackSummary(params.blueprint),
    blueprintJson: params.blueprint,
  });

  if (!row) {
    return null;
  }

  const blueprint = projectBlueprintSchema.parse(row.blueprintJson);
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    slug: row.slug,
    stackSummary: row.stackSummary,
    rawSpecText: row.rawSpecText,
    sourceFileName: row.sourceFileName,
    sourceFileKey: row.sourceFileKey,
    sourceFileSize: row.sourceFileSize,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    blueprint,
  };
}

export async function deleteUserProject(
  userId: string,
  projectId: string,
): Promise<boolean> {
  if (!projectId.trim()) {
    return false;
  }

  const client = getConvexHttpClient();
  const result = await client.mutation(api.backend.deleteUserProject, {
    serverSecret: getConvexServerSecret(),
    userId: userId as Id<"users">,
    projectId: projectId.trim(),
  });
  return Boolean(result?.deleted);
}
