import { projectBlueprintSchema, type ProjectBlueprint } from "@/domain";
import { generateContextFiles } from "./templates/context-files";
import { generateRootFiles } from "./templates/root-files";
import { generateSkillFiles } from "./templates/skill-files";
import { generateUiContextFiles } from "./templates/ui-context-files";
import type { GeneratedBundle, GeneratedFile } from "./types";

/**
 * Stage B — Deterministic Template Assembly.
 * Validates the canonical ProjectBlueprint and renders every root file,
 * context file, UI file (when applicable), skill, and Claude/T3 mirror
 * from a single source of truth.
 */
export function renderProjectBundle(
  inputBlueprint: ProjectBlueprint,
): GeneratedBundle {
  const blueprint = projectBlueprintSchema.parse(inputBlueprint);

  const { files: rootFiles, bootstrapPrompt } = generateRootFiles(blueprint);
  const contextFiles = generateContextFiles(blueprint);
  const uiContextFiles = generateUiContextFiles(blueprint);
  const skillFiles = generateSkillFiles(blueprint);

  const files: GeneratedFile[] = [
    ...rootFiles,
    ...contextFiles,
    ...uiContextFiles,
    ...skillFiles,
  ];

  return {
    projectSlug: blueprint.project.slug,
    blueprint,
    bootstrapPrompt,
    files,
  };
}
