import type { AiProviderId } from "@/ai/providers";
import type {
  AgentTargetId,
  BuilderProfileId,
  ProjectBlueprint,
} from "@/domain";
import type { GeneratedBundle, ValidationReport } from "@/engine";

export type WizardStep =
  | "landing"
  | "register"
  | "onboarding"
  | "spec"
  | "clarify"
  | "workspace";

export interface WizardStepMeta {
  id: Exclude<WizardStep, "landing" | "register">;
  number: string;
  label: string;
  shortLabel: string;
}

export const WIZARD_STEPS: readonly WizardStepMeta[] = [
  { id: "onboarding", number: "01", label: "Setup", shortLabel: "Setup" },
  { id: "spec", number: "02", label: "Your Idea", shortLabel: "Idea" },
  { id: "clarify", number: "03", label: "Choices", shortLabel: "Choices" },
  {
    id: "workspace",
    number: "04",
    label: "Preview & Download",
    shortLabel: "Download",
  },
];

export interface RegisteredLeadProfile {
  fullName: string;
  email: string;
  phone: string;
  registeredAt: number;
}

export interface PersistedDraft {
  builderProfile: BuilderProfileId;
  agentTargets: AgentTargetId[];
  provider: AiProviderId;
  modelOverride: string;
  specText: string;
  specFileName: string | null;
  updatedAt: number;
}

export interface GeneratedWorkspaceState {
  blueprint: ProjectBlueprint;
  bundle: GeneratedBundle;
  validation: ValidationReport;
  isDemoPreview?: boolean;
}

export interface QuestionSelection {
  optionId: string;
  customText: string;
}

export type ClarificationSelections = Record<string, QuestionSelection>;

const DRAFT_STORAGE_KEY = "graphflow:draft:v1";
const KEY_STORAGE_KEY = "graphflow:byok-key:v1";
const LEAD_STORAGE_KEY = "graphflow:lead-registered:v1";

export function loadDraftFromStorage(): Partial<PersistedDraft> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedDraft>;
  } catch {
    return null;
  }
}

export function saveDraftToStorage(draft: PersistedDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

export function loadRegisteredLead(): RegisteredLeadProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LEAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RegisteredLeadProfile>;
    if (parsed.fullName && parsed.email && parsed.phone) {
      return parsed as RegisteredLeadProfile;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRegisteredLead(lead: RegisteredLeadProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(lead));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadApiKeyFromSession(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(KEY_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveApiKeyToSession(apiKey: string): void {
  if (typeof window === "undefined") return;
  try {
    if (apiKey.trim()) {
      window.sessionStorage.setItem(KEY_STORAGE_KEY, apiKey);
    } else {
      window.sessionStorage.removeItem(KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}
