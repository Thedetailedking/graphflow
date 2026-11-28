"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FolderTree,
  GitBranch,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { StackPresetId } from "@/domain";
import { packageBundleAsZip } from "@/export";
import type { GeneratedFile } from "@/engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { GeneratedWorkspaceState } from "./types";

interface StepWorkspaceProps {
  workspace: GeneratedWorkspaceState;
  hasApiKey: boolean;
  isTweaking: boolean;
  tweakError: string | null;
  onQuickTweak: (tweakText: string) => Promise<void>;
  onSwitchDemoPreset: (presetId: StackPresetId) => void;
  onStartOver: () => void;
}

type WorkspaceTab = "setup" | "map" | "explorer" | "audit";

const LIVING_LEDGER_PATHS = new Set([
  "context/progress-tracker.md",
  "context/lessons.md",
  "context/ui-registry.md",
  "memory.md",
]);

interface ConnectionNode {
  id: string;
  label: string;
  role: string;
  plainEnglish: string;
  filePath: string;
  tag: string;
}

export function StepWorkspace({
  workspace,
  hasApiKey,
  isTweaking,
  tweakError,
  onQuickTweak,
  onSwitchDemoPreset,
  onStartOver,
}: StepWorkspaceProps) {
  const { blueprint, bundle, validation, isDemoPreview } = workspace;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("setup");
  const [selectedPath, setSelectedPath] = useState<string>("START-HERE.md");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedFile, setCopiedFile] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [tweakInput, setTweakInput] = useState("");

  // Reset selected file safely if user switches from UI preset to headless API preset
  useEffect(() => {
    if (!bundle.files.some((f) => f.path === selectedPath)) {
      setSelectedPath("START-HERE.md");
    }
  }, [bundle.files, selectedPath]);

  const activeFile: GeneratedFile =
    bundle.files.find((f) => f.path === selectedPath) ?? bundle.files[0]!;

  const groupedFiles = useMemo(() => {
    const groups: { title: string; items: GeneratedFile[] }[] = [
      {
        title: "Root Files",
        items: bundle.files.filter(
          (f) => f.kind === "root" || f.path === "CLAUDE.md",
        ),
      },
      {
        title: "Context (Durable Rules & Living Ledgers)",
        items: bundle.files.filter(
          (f) => f.kind === "context" || f.kind === "ui-context",
        ),
      },
      {
        title: "Workflow Skills (.agents/skills)",
        items: bundle.files.filter((f) => f.kind === "skill"),
      },
      {
        title: "Claude / T3 Mirror (.claude/skills)",
        items: bundle.files.filter(
          (f) => f.kind === "claude-mirror" && f.path !== "CLAUDE.md",
        ),
      },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [bundle.files]);

  const connectionNodes: ConnectionNode[] = useMemo(() => {
    const nodes: ConnectionNode[] = [
      {
        id: "agents",
        label: "AGENTS.md",
        role: "Operating Contract & Selective Router",
        plainEnglish:
          "Routes your agent to only the relevant context files, enforces authority order, and mandates zero-credit Graphify code lookup.",
        filePath: "AGENTS.md",
        tag: "Hub",
      },
      {
        id: "context",
        label: "context/*",
        role: "Durable Project Truth",
        plainEnglish: `Defines your ${blueprint.stack.framework} boundaries, workspace/auth invariants, dependency policy, and exact test/build commands.`,
        filePath: "context/architecture.md",
        tag: "Durable Rules",
      },
      {
        id: "progress",
        label: "progress-tracker.md",
        role: "Day-0 Living Progress Ledger",
        plainEnglish:
          "Starts empty on Day 0—never pre-filled with fake progress. Updated only after code passes /review and Graphify verification.",
        filePath: "context/progress-tracker.md",
        tag: "Living Ledger",
      },
      {
        id: "graph",
        label: "/graph",
        role: "Primary Front-Door Coordinator",
        plainEnglish:
          "Your main entry command. Routes tiny fixes directly or invokes /architect, pauses only for blueprint approval, dispatches bounded worker contracts, and repairs failed units.",
        filePath: ".agents/skills/graph/SKILL.md",
        tag: "Entry Spine",
      },
      {
        id: "architect",
        label: "/architect",
        role: "Approval-Gated Feature Blueprints",
        plainEnglish:
          "Invoked by /graph (or directly) to draft observable edge-case checks and non-circular task contracts in context/blueprints/.",
        filePath: ".agents/skills/architect/SKILL.md",
        tag: "Planning",
      },
      {
        id: "review",
        label: "/review",
        role: "Read-Only Independent Assessor",
        plainEnglish:
          "Audits project-specific domain risks, Anti-Falsification rules, and Graphify code truth—returning bounded repair packets for failed units.",
        filePath: ".agents/skills/review/SKILL.md",
        tag: "Verification",
      },
      {
        id: "lessons",
        label: "lessons.md",
        role: "Self-Improving Evidence Ledger",
        plainEnglish:
          "Starts empty on Day 0. Captures Rule / Evidence / Applies To lessons from real fixed defects so mistakes never repeat.",
        filePath: "context/lessons.md",
        tag: "Living Ledger",
      },
      {
        id: "remember",
        label: "/remember",
        role: "Save & Restore Handoffs",
        plainEnglish:
          "Two-mode (/remember save & /remember restore) secret-free session continuity in memory.md without duplicating context/.",
        filePath: ".agents/skills/remember/SKILL.md",
        tag: "Continuity",
      },
    ];

    if (blueprint.stack.hasUi) {
      nodes.push({
        id: "imprint",
        label: "/imprint & ui-registry.md",
        role: "Post-Review UI Pattern Steward",
        plainEnglish:
          "ui-registry.md starts empty on Day 0. /imprint records reusable UI patterns only after they are built, reviewed, and approved.",
        filePath: "context/ui-registry.md",
        tag: "Living UI Ledger",
      });
    }

    return nodes;
  }, [blueprint.stack.framework, blueprint.stack.hasUi]);

  async function handleCopyPrompt() {
    await navigator.clipboard.writeText(bundle.bootstrapPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  }

  async function handleCopyActiveFile() {
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1800);
  }

  async function handleDownloadZip() {
    setDownloadError(null);
    setIsDownloading(true);
    try {
      const packaged = await packageBundleAsZip(bundle);
      const copyBuffer = new Uint8Array(packaged.bytes.byteLength);
      copyBuffer.set(packaged.bytes);
      const blob = new Blob([copyBuffer.buffer], {
        type: "application/zip",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = packaged.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setDownloadError(
        error instanceof Error ? error.message : "Could not package ZIP.",
      );
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleSubmitTweak(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = tweakInput.trim();
    if (!trimmed) return;
    await onQuickTweak(trimmed);
    setTweakInput("");
  }

  return (
    <div className="animate-step-in mx-auto max-w-6xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-8 sm:py-8 xl:max-w-7xl">
      {/* Sample Workspace Preset Switcher (only shown in Sample Preview mode) */}
      {isDemoPreview && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-accent/50 px-4 py-3 text-xs">
          <span className="text-accent-foreground">
            <strong>Sample Workspace Mode:</strong> Switch presets to inspect
            how UI vs. Headless API and Supabase vs. InsForge bundles adapt
            automatically:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "nextjs-supabase", label: "Web · Supabase" },
                { id: "nextjs-insforge", label: "Web · InsForge" },
                { id: "python-fastapi", label: "Headless API · FastAPI" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSwitchDemoPreset(preset.id)}
                className={cn(
                  "cursor-pointer rounded-md border px-2.5 py-1 font-mono text-[11px] transition-colors",
                  blueprint.stack.presetId === preset.id
                    ? "border-primary bg-primary text-primary-foreground font-semibold"
                    : "border-border bg-background/80 text-muted-foreground hover:text-foreground",
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:p-6">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">
              <ShieldCheck className="h-3.5 w-3.5" />
              {validation.valid
                ? `Validated · ${validation.checkedFiles} files · 0 errors`
                : `${validation.errorCount} validation issue(s)`}
            </Badge>
            <Badge variant="mono">{blueprint.project.slug}/</Badge>
            <Badge variant="outline">{blueprint.stack.framework}</Badge>
            <Badge variant="outline">{blueprint.stack.database}</Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {blueprint.project.name}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {blueprint.project.tagline}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            type="button"
            variant="outline"
            onClick={onStartOver}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            New Project
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={!validation.valid || isDownloading}
            onClick={() => void handleDownloadZip()}
            className="h-11 w-full sm:w-auto"
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            Download {blueprint.project.slug}.zip
          </Button>
        </div>
      </div>

      {downloadError && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {downloadError}
        </div>
      )}

      {/* Quick-Tweak Bar */}
      <Card className="bg-card">
        <CardContent className="p-4">
          <form
            onSubmit={(e) => void handleSubmitTweak(e)}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="flex flex-1 items-center gap-2 rounded-lg border border-input bg-background px-3 focus-within:border-primary focus-within:ring-2 focus-within:ring-ring">
              <Sparkles className="h-4 w-4 shrink-0 text-primary" />
              <input
                type="text"
                value={tweakInput}
                onChange={(e) => setTweakInput(e.target.value)}
                disabled={!hasApiKey || isTweaking}
                placeholder={
                  hasApiKey
                    ? 'Quick-Tweak: e.g. "Switch database & auth to InsForge" or "Add Paystack billing rules"'
                    : "Add an API key in Step 1 to enable AI Quick-Tweak updates"
                }
                className="h-11 w-full bg-transparent text-base text-foreground placeholder:text-muted-foreground/65 focus:outline-none sm:h-10 sm:text-sm"
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              disabled={!hasApiKey || !tweakInput.trim() || isTweaking}
              className="h-11 w-full sm:h-10 sm:w-auto"
            >
              {isTweaking ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating Blueprint…
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  Apply Tweak
                </>
              )}
            </Button>
          </form>
          {tweakError && (
            <p className="mt-2 text-xs text-destructive">{tweakError}</p>
          )}
        </CardContent>
      </Card>

      {/* Workspace Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-border pb-3 sm:flex-wrap">
        {(
          [
            {
              id: "setup",
              label: "Launch & Bootstrap Prompt",
              icon: Terminal,
            },
            {
              id: "map",
              label: "Visual Connection Map",
              icon: GitBranch,
            },
            {
              id: "explorer",
              label: `File Explorer (${bundle.files.length})`,
              icon: FolderTree,
            },
            {
              id: "audit",
              label: `Static Audit (${validation.passedChecks.length})`,
              icon: ShieldCheck,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                active
                  ? "bg-accent text-accent-foreground border border-primary/30"
                  : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Launch & Agent Bootstrap Prompt */}
      {activeTab === "setup" && (
        <div className="animate-step-in grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-4">
            {[
              {
                num: "01",
                title: `Unzip ${blueprint.project.slug}.zip`,
                desc: "Unzipping creates one clean project folder with hidden .agents/, .claude/, and .graph/ folders already in place.",
              },
              {
                num: "02",
                title: "Open the folder in your coding agent",
                desc: "Open the unzipped folder directly in T3 Code, Codex, Antigravity, or Claude Code.",
              },
              {
                num: "03",
                title: "Paste the Bootstrap Prompt on the right",
                desc: "Your coding agent automatically installs Graphify + Ponytail, checks your setup, explains Phase 1, and starts /architect.",
              },
            ].map((step) => (
              <Card key={step.num} className="interactive-card bg-card">
                <CardContent className="flex items-start gap-4 p-5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-accent font-mono text-xs font-semibold text-accent-foreground">
                    {step.num}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-foreground">
                      {step.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {step.desc}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden bg-card">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3">
              <div className="flex items-center gap-2 font-mono text-xs text-foreground">
                <Terminal className="h-3.5 w-3.5 text-primary" />
                <span>One-Time Agent Bootstrap Prompt</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant={copiedPrompt ? "default" : "outline"}
                onClick={() => void handleCopyPrompt()}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Prompt
                  </>
                )}
              </Button>
            </div>
            <CardContent className="p-5">
              <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-4 font-mono text-xs leading-relaxed text-foreground">
                {bundle.bootstrapPrompt}
              </pre>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Plain-English Visual Connection Map */}
      {activeTab === "map" && (
        <div className="animate-step-in space-y-5">
          <div className="rounded-xl border border-primary/20 bg-accent/40 p-4 text-xs leading-relaxed text-accent-foreground">
            <strong>Durable Rules vs. Day-0 Living Ledgers:</strong> Durable
            context files (<code className="font-mono">architecture.md</code>,{" "}
            <code className="font-mono">code-standards.md</code>) hold your
            project truth upfront, while living ledgers (
            <code className="font-mono">progress-tracker.md</code>,{" "}
            <code className="font-mono">ui-registry.md</code>,{" "}
            <code className="font-mono">memory.md</code>) start clean on Day 0
            and are populated by your skills as verified code is built.
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {connectionNodes.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  setSelectedPath(node.filePath);
                  setActiveTab("explorer");
                }}
                className="interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-5 text-left"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {node.label}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {node.tag}
                    </Badge>
                  </div>
                  <p className="text-xs font-medium text-foreground">
                    {node.role}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {node.plainEnglish}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
                  <span className="truncate">{node.filePath}</span>
                  <span className="shrink-0 text-primary">Inspect →</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: In-Browser File Explorer */}
      {activeTab === "explorer" && (
        <div className="animate-step-in space-y-4 lg:grid lg:grid-cols-[300px_1fr] lg:gap-5 lg:space-y-0">
          {/* Mobile File Selector Dropdown */}
          <div className="space-y-1.5 lg:hidden">
            <label
              htmlFor="mobile-file-select"
              className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Select Generated File ({bundle.files.length})
            </label>
            <select
              id="mobile-file-select"
              value={activeFile.path}
              onChange={(e) => setSelectedPath(e.target.value)}
              className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {groupedFiles.map((group) => (
                <optgroup key={group.title} label={group.title}>
                  {group.items.map((file) => (
                    <option key={file.path} value={file.path}>
                      {file.path}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <Card className="hidden h-fit max-h-[620px] overflow-auto bg-card lg:block">
            <CardContent className="space-y-4 p-4">
              {groupedFiles.map((group) => (
                <div key={group.title} className="space-y-1">
                  <p className="px-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.title}
                  </p>
                  {group.items.map((file) => {
                    const isSelected = file.path === activeFile.path;
                    const isLivingLedger = LIVING_LEDGER_PATHS.has(file.path);
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors",
                          isSelected
                            ? "bg-accent text-accent-foreground font-medium"
                            : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                          <span className="truncate">{file.path}</span>
                        </span>
                        {isLivingLedger && (
                          <span className="shrink-0 rounded border border-primary/25 bg-accent/60 px-1.5 py-0.5 text-[9px] uppercase text-accent-foreground">
                            Ledger
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="overflow-hidden bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <p className="font-mono text-xs font-semibold text-foreground">
                    {activeFile.path}
                  </p>
                  {LIVING_LEDGER_PATHS.has(activeFile.path) && (
                    <Badge variant="default" className="text-[10px]">
                      Day-0 Living Ledger
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {activeFile.description}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleCopyActiveFile()}
              >
                {copiedFile ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy File
                  </>
                )}
              </Button>
            </div>
            <CardContent className="p-0">
              <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-foreground">
                {activeFile.content || "(empty directory placeholder file)"}
              </pre>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: Stage C Static Validator Audit */}
      {activeTab === "audit" && (
        <div className="animate-step-in grid gap-5 md:grid-cols-2">
          <Card className="bg-card">
            <CardContent className="space-y-3 p-6">
              <h3 className="text-base font-semibold text-foreground">
                Passed Consistency &amp; Workflow Checks
              </h3>
              <ul className="space-y-2.5">
                {validation.passedChecks.map((check) => (
                  <li
                    key={check}
                    className="flex items-start gap-2.5 rounded-lg border border-border bg-background/60 p-3 text-xs text-foreground"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{check}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="bg-card">
            <CardContent className="space-y-3 p-6">
              <h3 className="text-base font-semibold text-foreground">
                Validation Issues ({validation.issues.length})
              </h3>
              {validation.issues.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-primary/25 bg-accent/40 p-8 text-center">
                  <ShieldCheck className="h-7 w-7 text-primary" />
                  <p className="text-sm font-medium text-accent-foreground">
                    Zero broken references, drift, or contradictions detected.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    This bundle is ready to unzip and open directly in your
                    coding agent.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2">
                  {validation.issues.map((issue, idx) => (
                    <li
                      key={`${issue.code}-${idx}`}
                      className="flex items-start gap-2 rounded-lg border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        <strong>{issue.code}:</strong> {issue.message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
