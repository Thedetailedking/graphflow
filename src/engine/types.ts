import type { ProjectBlueprint } from "@/domain";

export type GeneratedFileKind =
  | "root"
  | "context"
  | "ui-context"
  | "skill"
  | "claude-mirror"
  | "placeholder";

export interface GeneratedFile {
  /** Path relative to the generated project root, using forward slashes (e.g. "AGENTS.md", "context/architecture.md"). */
  path: string;
  content: string;
  kind: GeneratedFileKind;
  description: string;
}

export interface GeneratedBundle {
  projectSlug: string;
  blueprint: ProjectBlueprint;
  bootstrapPrompt: string;
  files: GeneratedFile[];
}

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  code: string;
  severity: ValidationSeverity;
  message: string;
  filePath?: string;
}

export interface ValidationReport {
  valid: boolean;
  checkedFiles: number;
  errorCount: number;
  warningCount: number;
  passedChecks: string[];
  issues: ValidationIssue[];
}
