import "server-only";

import { randomUUID } from "node:crypto";
import { projectBlueprintSchema, type ProjectBlueprint } from "@/domain";
import { getInsForgeAdminClient } from "@/lib/insforge/server";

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

interface ProjectSummaryRow {
  id: string;
  name: string;
  slug: string;
  stack_summary: string;
  source_file_name: string | null;
  source_file_size: number | null;
  created_at: string;
  updated_at: string;
}

interface ProjectFullRow extends ProjectSummaryRow {
  user_id: string;
  raw_spec_text: string;
  source_file_key: string | null;
  blueprint_json: unknown;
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

function toProjectSummary(row: ProjectSummaryRow): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    stackSummary: row.stack_summary,
    sourceFileName: row.source_file_name ?? null,
    sourceFileSize: row.source_file_size ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toProjectRecord(row: ProjectFullRow): ProjectRecord {
  const blueprint = projectBlueprintSchema.parse(row.blueprint_json);
  return {
    ...toProjectSummary(row),
    userId: row.user_id,
    rawSpecText: row.raw_spec_text,
    sourceFileKey: row.source_file_key ?? null,
    blueprint,
  };
}

/**
 * Uploads an original spec document (.docx, .pdf, .md, .txt) to the private
 * `spec-documents` bucket under `<userId>/<uuid>-<safeFileName>`.
 */
export async function uploadUserSpecDocument(params: {
  userId: string;
  fileName: string;
  bytes: Uint8Array;
  mimeType?: string;
}): Promise<{ storageKey: string; fileName: string; fileSize: number }> {
  const admin = getInsForgeAdminClient();
  const safeName = sanitizeStorageFileName(params.fileName);
  const storageKey = `${params.userId}/${randomUUID()}-${safeName}`;
  const blob = new Blob([Buffer.from(params.bytes)], {
    type: params.mimeType || "application/octet-stream",
  });

  const { data, error } = await admin.storage
    .from(SPEC_DOCUMENTS_BUCKET)
    .upload(storageKey, blob);

  if (error) {
    throw new Error(error.message || "Could not store uploaded spec document.");
  }

  return {
    storageKey: data?.key || storageKey,
    fileName: params.fileName.trim() || safeName,
    fileSize: params.bytes.byteLength,
  };
}

export async function downloadUserSpecDocument(
  storageKey: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const admin = getInsForgeAdminClient();
  const { data, error } = await admin.storage
    .from(SPEC_DOCUMENTS_BUCKET)
    .download(storageKey);

  if (error || !data) {
    return null;
  }

  const arrayBuffer = await data.arrayBuffer();
  return {
    bytes: new Uint8Array(arrayBuffer),
    contentType: data.type || "application/octet-stream",
  };
}

export async function deleteUserSpecDocument(storageKey: string): Promise<void> {
  const admin = getInsForgeAdminClient();
  await admin.storage.from(SPEC_DOCUMENTS_BUCKET).remove(storageKey);
}

export async function listUserProjects(
  userId: string,
): Promise<ProjectSummary[]> {
  const admin = getInsForgeAdminClient();
  const { data, error } = await admin.database
    .from("projects")
    .select(
      "id, name, slug, stack_summary, source_file_name, source_file_size, created_at, updated_at",
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return (data as ProjectSummaryRow[]).map(toProjectSummary);
}

export async function getUserProjectById(
  userId: string,
  projectId: string,
): Promise<ProjectRecord | null> {
  if (!isValidUuid(projectId)) {
    return null;
  }

  const admin = getInsForgeAdminClient();
  const { data, error } = await admin.database
    .from("projects")
    .select(
      "id, user_id, name, slug, stack_summary, raw_spec_text, source_file_name, source_file_key, source_file_size, blueprint_json, created_at, updated_at",
    )
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return toProjectRecord(data as ProjectFullRow);
}

export async function createUserProject(params: {
  userId: string;
  blueprint: ProjectBlueprint;
  rawSpecText: string;
  sourceFileName?: string | null;
  sourceFileKey?: string | null;
  sourceFileSize?: number | null;
}): Promise<ProjectRecord> {
  const admin = getInsForgeAdminClient();
  const now = new Date().toISOString();

  // Only allow storage keys belonging to this user's prefix
  const verifiedStorageKey =
    params.sourceFileKey &&
    params.sourceFileKey.startsWith(`${params.userId}/`)
      ? params.sourceFileKey
      : null;

  const { data, error } = await admin.database
    .from("projects")
    .insert([
      {
        user_id: params.userId,
        name: params.blueprint.project.name,
        slug: params.blueprint.project.slug,
        stack_summary: buildStackSummary(params.blueprint),
        raw_spec_text: params.rawSpecText,
        source_file_name: params.sourceFileName?.trim() || null,
        source_file_key: verifiedStorageKey,
        source_file_size: params.sourceFileSize ?? null,
        blueprint_json: params.blueprint,
        created_at: now,
        updated_at: now,
      },
    ])
    .select(
      "id, user_id, name, slug, stack_summary, raw_spec_text, source_file_name, source_file_key, source_file_size, blueprint_json, created_at, updated_at",
    )
    .maybeSingle();

  if (error || !data) {
    throw new Error(error?.message || "Could not save generated project.");
  }

  return toProjectRecord(data as ProjectFullRow);
}

export async function updateUserProjectBlueprint(params: {
  userId: string;
  projectId: string;
  blueprint: ProjectBlueprint;
}): Promise<ProjectRecord | null> {
  if (!isValidUuid(params.projectId)) {
    return null;
  }

  const admin = getInsForgeAdminClient();
  const { data, error } = await admin.database
    .from("projects")
    .update({
      name: params.blueprint.project.name,
      slug: params.blueprint.project.slug,
      stack_summary: buildStackSummary(params.blueprint),
      blueprint_json: params.blueprint,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.projectId)
    .eq("user_id", params.userId)
    .select(
      "id, user_id, name, slug, stack_summary, raw_spec_text, source_file_name, source_file_key, source_file_size, blueprint_json, created_at, updated_at",
    )
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return toProjectRecord(data as ProjectFullRow);
}

export async function deleteUserProject(
  userId: string,
  projectId: string,
): Promise<boolean> {
  if (!isValidUuid(projectId)) {
    return false;
  }

  const admin = getInsForgeAdminClient();
  const { data: existing, error: fetchError } = await admin.database
    .from("projects")
    .select("id, source_file_key")
    .eq("id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (fetchError || !existing) {
    return false;
  }

  const { error: deleteError } = await admin.database
    .from("projects")
    .delete()
    .eq("id", projectId)
    .eq("user_id", userId);

  if (deleteError) {
    throw new Error(deleteError.message || "Could not delete project.");
  }

  const storageKey =
    typeof existing.source_file_key === "string"
      ? existing.source_file_key
      : null;

  if (storageKey) {
    try {
      await deleteUserSpecDocument(storageKey);
    } catch {
      // Non-fatal: DB row is already deleted
    }
  }

  return true;
}
