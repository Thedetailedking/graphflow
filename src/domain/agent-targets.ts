import { z } from "zod";

export const AGENT_TARGET_IDS = [
  "t3-code",
  "codex",
  "antigravity",
  "claude-code",
] as const;

export const agentTargetIdSchema = z.enum(AGENT_TARGET_IDS);
export type AgentTargetId = z.infer<typeof agentTargetIdSchema>;

export interface AgentTargetConfig {
  id: AgentTargetId;
  name: string;
  tagline: string;
  primaryInstructionFile: "AGENTS.md" | "CLAUDE.md";
  primarySkillsDir: ".agents/skills" | ".claude/skills";
  requiresClaudeMirror: boolean;
  supportsFreshSubagentReview: boolean;
  subagentReviewHint: string;
}

export const AGENT_TARGETS: Record<AgentTargetId, AgentTargetConfig> = {
  "t3-code": {
    id: "t3-code",
    name: "T3 Code",
    tagline: "Multi-provider coding workspace supporting AGENTS.md, CLAUDE.md, and subagents",
    primaryInstructionFile: "AGENTS.md",
    primarySkillsDir: ".agents/skills",
    requiresClaudeMirror: true,
    supportsFreshSubagentReview: true,
    subagentReviewHint:
      "Launch /review in a fresh delegated/subagent context so the reviewer audits files and tests without inheriting implementer blind spots.",
  },
  codex: {
    id: "codex",
    name: "Codex",
    tagline: "Reads AGENTS.md and .agents/skills/* natively with subagent support",
    primaryInstructionFile: "AGENTS.md",
    primarySkillsDir: ".agents/skills",
    requiresClaudeMirror: false,
    supportsFreshSubagentReview: true,
    subagentReviewHint:
      "Spawn a fresh Codex subagent for /review with read-only or isolated verification scope before marking tasks complete.",
  },
  antigravity: {
    id: "antigravity",
    name: "Antigravity",
    tagline: "Reads AGENTS.md and .agents/skills/* with native subagent orchestration",
    primaryInstructionFile: "AGENTS.md",
    primarySkillsDir: ".agents/skills",
    requiresClaudeMirror: false,
    supportsFreshSubagentReview: true,
    subagentReviewHint:
      "Invoke a fresh Antigravity subagent for /review to independently verify code, tests, and Graphify state.",
  },
  "claude-code": {
    id: "claude-code",
    name: "Claude Code",
    tagline: "Reads CLAUDE.md (@AGENTS.md pointer) and .claude/skills/* mirror",
    primaryInstructionFile: "CLAUDE.md",
    primarySkillsDir: ".claude/skills",
    requiresClaudeMirror: true,
    supportsFreshSubagentReview: true,
    subagentReviewHint:
      "Run /review in a fresh Claude subagent context so verification is independent from the implementation turn.",
  },
};

export const AGENT_TARGET_LIST: readonly AgentTargetConfig[] =
  AGENT_TARGET_IDS.map((id) => AGENT_TARGETS[id]);

export interface ResolvedAgentLayout {
  targets: AgentTargetId[];
  includeClaudeMd: boolean;
  mirrorClaudeSkills: boolean;
  skillDirectories: string[];
  supportsFreshSubagents: boolean;
}

export function resolveAgentLayout(
  targets: readonly AgentTargetId[],
): ResolvedAgentLayout {
  const uniqueTargets = Array.from(new Set(targets));
  const needsClaudeMirror = uniqueTargets.some(
    (id) => AGENT_TARGETS[id].requiresClaudeMirror,
  );
  const supportsFreshSubagents = uniqueTargets.some(
    (id) => AGENT_TARGETS[id].supportsFreshSubagentReview,
  );

  const skillDirectories = [".agents/skills"];
  if (needsClaudeMirror) {
    skillDirectories.push(".claude/skills");
  }

  return {
    targets: uniqueTargets,
    includeClaudeMd: needsClaudeMirror,
    mirrorClaudeSkills: needsClaudeMirror,
    skillDirectories,
    supportsFreshSubagents,
  };
}
