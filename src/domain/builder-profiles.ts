import { z } from "zod";

export const BUILDER_PROFILE_IDS = [
  "first-time",
  "intermediate",
  "experienced",
] as const;

export const builderProfileIdSchema = z.enum(BUILDER_PROFILE_IDS);
export type BuilderProfileId = z.infer<typeof builderProfileIdSchema>;

export interface BuilderProfileConfig {
  id: BuilderProfileId;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  webAppBehavior: string;
  agentCommunicationSummary: string;
  agentCommunicationRules: readonly string[];
  showJargonExplanations: boolean;
  defaultToFastTrack: boolean;
}

export const BUILDER_PROFILES: Record<BuilderProfileId, BuilderProfileConfig> = {
  "first-time": {
    id: "first-time",
    label: "First-Time / Non-Technical Builder",
    shortLabel: "First-time builder",
    tagline: "Plain English everywhere, zero jargon, guided defaults",
    description:
      "You have a great app idea and want AI to handle the technical heavy lifting while explaining what is happening in everyday language.",
    webAppBehavior:
      "Explains why each stack and workflow choice matters in plain English, pre-selects beginner-friendly defaults, and offers 1-click Accept All Recommendations.",
    agentCommunicationSummary:
      "Plain-English Teaching Rule: explain plans, errors, reviews, and completed steps in everyday language so you learn how your software works as you build.",
    agentCommunicationRules: [
      "Always explain plans, architectural choices, errors, and completed steps in plain, everyday English before showing technical details.",
      "Whenever you introduce a technical term (such as API, database migration, environment variable, or typecheck), briefly explain what it does in one sentence.",
      "Summarize what changed and why it matters to the user's actual app features after every verified milestone.",
      "If a manual step is needed (like adding an API key or installing Python for Graphify), give exact copy-paste instructions and explain what each step accomplishes.",
    ],
    showJargonExplanations: true,
    defaultToFastTrack: true,
  },
  intermediate: {
    id: "intermediate",
    label: "Emerging / Intermediate Developer",
    shortLabel: "Some coding experience",
    tagline: "Clear plain-English summaries paired with standard engineering terms",
    description:
      "You have built projects or scripts before and want clear trade-off explanations alongside solid software architecture.",
    webAppBehavior:
      "Pairs concise plain-English explanations with standard engineering terminology and highlights key architectural trade-offs.",
    agentCommunicationSummary:
      "Balances clear plain-English summaries with concise architectural reasoning and file-level pointers.",
    agentCommunicationRules: [
      "Start each blueprint, review, and handoff with a concise plain-English summary, then provide specific file paths and engineering reasoning.",
      "Call out non-obvious trade-offs (e.g., server vs. client boundaries, schema constraints, performance implications) so the builder can make informed calls.",
      "Keep explanations practical and concrete rather than lecturing on basics.",
    ],
    showJargonExplanations: false,
    defaultToFastTrack: false,
  },
  experienced: {
    id: "experienced",
    label: "Experienced Developer",
    shortLabel: "Experienced developer",
    tagline: "High-signal technical trade-offs, fast overrides, direct inspection",
    description:
      "You ship production software regularly and want tight invariants, clean boundaries, and verifiable execution without fluff.",
    webAppBehavior:
      "Shows concise technical trade-offs, fast custom stack overrides, and direct inspection of the generated blueprint and skills.",
    agentCommunicationSummary:
      "Crisp, high-signal engineering communication focused on invariants, boundaries, and verification evidence.",
    agentCommunicationRules: [
      "Communicate concisely with high technical signal: focus on invariants, boundaries, failure modes, and concrete verification evidence.",
      "Skip introductory explanations of standard concepts; surface assumptions, edge cases, and command outputs directly.",
      "Cite exact file paths, symbol names, and command results when reporting progress or review findings.",
    ],
    showJargonExplanations: false,
    defaultToFastTrack: false,
  },
};

export const BUILDER_PROFILE_LIST: readonly BuilderProfileConfig[] =
  BUILDER_PROFILE_IDS.map((id) => BUILDER_PROFILES[id]);
