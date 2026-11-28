"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import {
  AI_PROVIDER_LIST,
  AI_PROVIDERS,
  type AiProviderId,
} from "@/ai/providers";
import {
  AGENT_TARGET_LIST,
  BUILDER_PROFILE_LIST,
  type AgentTargetId,
  type BuilderProfileId,
  type ClarificationRound,
} from "@/domain";

interface ClarificationAnswer {
  questionId: string;
  topic: string;
  question: string;
  selectedOptionLabel: string;
  customAnswer?: string;
}
import { SAMPLE_SPECS } from "@/ingest/sample-specs";
import { StepClarify } from "@/components/wizard/step-clarify";
import type { ClarificationSelections } from "@/components/wizard/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { SavedApiKeySummary } from "@/lib/insforge/vault";

interface NewProjectClientProps {
  defaultBuilderProfile: BuilderProfileId;
  defaultAgentTargets: AgentTargetId[];
  defaultProvider: AiProviderId;
  initialSavedKeys: SavedApiKeySummary[];
}

export function NewProjectClient({
  defaultBuilderProfile,
  defaultAgentTargets,
  defaultProvider,
  initialSavedKeys,
}: NewProjectClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [savedKeys, setSavedKeys] =
    useState<SavedApiKeySummary[]>(initialSavedKeys);

  // Pick a provider that already has a saved key if available, otherwise user's preferred provider
  const initialProvider =
    initialSavedKeys.find((k) => k.provider === defaultProvider)?.provider ??
    initialSavedKeys[0]?.provider ??
    defaultProvider;

  const [provider, setProvider] = useState<AiProviderId>(initialProvider);
  const [useOneTimeKey, setUseOneTimeKey] = useState(
    !initialSavedKeys.some((k) => k.provider === initialProvider),
  );
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [saveKeyToVault, setSaveKeyToVault] = useState(false);

  // Spec & uploaded document metadata
  const [specText, setSpecText] = useState("");
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState<string | null>(null);
  const [sourceFileSize, setSourceFileSize] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Collapsible per-project defaults override
  const [showDefaults, setShowDefaults] = useState(false);
  const [builderProfile, setBuilderProfile] = useState<BuilderProfileId>(
    defaultBuilderProfile,
  );
  const [agentTargets, setAgentTargets] = useState<AgentTargetId[]>(
    defaultAgentTargets.length > 0 ? defaultAgentTargets : ["t3-code", "codex"],
  );

  // Step 2 clarification state
  const [clarificationRound, setClarificationRound] =
    useState<ClarificationRound | null>(null);
  const [selections, setSelections] = useState<ClarificationSelections>({});

  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState<string>("Working…");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const savedKeyForProvider = savedKeys.find((k) => k.provider === provider);
  const usingVaultKey = Boolean(savedKeyForProvider) && !useOneTimeKey;
  const providerMeta = AI_PROVIDERS[provider];

  function handleSelectProvider(next: AiProviderId) {
    setProvider(next);
    const hasSaved = savedKeys.some((k) => k.provider === next);
    setUseOneTimeKey(!hasSaved);
    setErrorMessage(null);
  }

  function toggleAgentTarget(id: AgentTargetId) {
    setAgentTargets((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  }

  async function handleFileUpload(file: File) {
    setIsUploading(true);
    setErrorMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/ingest", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        text?: string;
        fileName?: string;
        storageKey?: string | null;
        fileSize?: number;
        error?: string;
      };
      if (!res.ok || !data.text) {
        throw new Error(data.error || "Could not read that file.");
      }
      setSpecText(data.text);
      setSourceFileName(data.fileName ?? file.name);
      setSourceFileKey(data.storageKey ?? null);
      setSourceFileSize(data.fileSize ?? file.size);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not upload file.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  async function resolveCredentialsPayload(): Promise<
    | { provider: AiProviderId; useSavedKey: true }
    | { provider: AiProviderId; apiKey: string }
    | null
  > {
    if (usingVaultKey) {
      return { provider, useSavedKey: true };
    }

    const trimmed = sessionApiKey.trim();
    if (trimmed.length < 8) {
      setErrorMessage(
        `Please paste a valid ${providerMeta.name} API key (${providerMeta.keyPrefixHint}).`,
      );
      return null;
    }

    if (saveKeyToVault) {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: trimmed }),
      });
      if (res.ok) {
        const data = (await res.json()) as { key?: SavedApiKeySummary };
        if (data.key) {
          setSavedKeys((prev) => [
            data.key!,
            ...prev.filter((k) => k.provider !== data.key!.provider),
          ]);
          setUseOneTimeKey(false);
          setSessionApiKey("");
          setSaveKeyToVault(false);
          return { provider, useSavedKey: true };
        }
      }
    }

    return { provider, apiKey: trimmed };
  }

  function buildClarificationAnswers(
    round: ClarificationRound,
    useRecommendationsOnly = false,
  ): ClarificationAnswer[] {
    return round.questions.map((q) => {
      const recommended = q.options.find((o) => o.recommended) ?? q.options[0]!;
      const chosen = useRecommendationsOnly
        ? recommended
        : (q.options.find((o) => o.id === selections[q.id]?.optionId) ??
          recommended);
      const custom = useRecommendationsOnly
        ? ""
        : (selections[q.id]?.customText?.trim() ?? "");

      return {
        questionId: q.id,
        topic: q.topic,
        question: q.question,
        selectedOptionLabel: chosen.label,
        ...(custom ? { customAnswer: custom } : {}),
      };
    });
  }

  async function runAnalyze(
    roundNumber: 1 | 2,
    previousAnswers?: ClarificationAnswer[],
  ) {
    if (specText.trim().length < 20) {
      setErrorMessage(
        "Please describe your app idea or upload a specification first.",
      );
      return;
    }

    setIsBusy(true);
    setBusyLabel(
      roundNumber === 1 ? "Analyzing your idea…" : "Checking follow-ups…",
    );
    setErrorMessage(null);

    try {
      const credentials = await resolveCredentialsPayload();
      if (!credentials) {
        setIsBusy(false);
        return;
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials,
          specText: specText.trim(),
          builderProfile,
          agentTargets,
          roundNumber,
          previousAnswers,
        }),
      });
      const data = (await res.json()) as ClarificationRound & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not analyze specification.");
      }

      setClarificationRound(data);
      setSelections({});
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not analyze specification.",
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function runGenerate(answers: ClarificationAnswer[]) {
    if (specText.trim().length < 20) {
      setErrorMessage(
        "Please describe your app idea or upload a specification first.",
      );
      return;
    }

    setIsBusy(true);
    setBusyLabel("Generating & saving workspace…");
    setErrorMessage(null);

    try {
      const credentials = await resolveCredentialsPayload();
      if (!credentials) {
        setIsBusy(false);
        return;
      }

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials,
          specText: specText.trim(),
          builderProfile,
          agentTargets,
          clarificationAnswers: answers,
          sourceFileName,
          sourceFileKey,
          sourceFileSize,
        }),
      });
      const data = (await res.json()) as {
        projectId?: string | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Could not generate workspace.");
      }

      if (data.projectId) {
        router.push(`/projects/${data.projectId}`);
        router.refresh();
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not generate workspace.",
      );
      setIsBusy(false);
    }
  }

  // Step 2 — Quick Decisions
  if (clarificationRound) {
    return (
      <StepClarify
        round={clarificationRound}
        selections={selections}
        isBusy={isBusy}
        errorMessage={errorMessage}
        onSelectOption={(questionId, optionId) =>
          setSelections((prev) => ({
            ...prev,
            [questionId]: {
              optionId,
              customText: prev[questionId]?.customText ?? "",
            },
          }))
        }
        onChangeCustomText={(questionId, text) =>
          setSelections((prev) => ({
            ...prev,
            [questionId]: {
              optionId:
                prev[questionId]?.optionId ??
                clarificationRound.questions
                  .find((q) => q.id === questionId)
                  ?.options.find((o) => o.recommended)?.id ??
                clarificationRound.questions.find((q) => q.id === questionId)
                  ?.options[0]?.id ??
                "",
              customText: text,
            },
          }))
        }
        onAcceptAllAndGenerate={() =>
          runGenerate(buildClarificationAnswers(clarificationRound, true))
        }
        onRunSecondRound={() =>
          runAnalyze(2, buildClarificationAnswers(clarificationRound, false))
        }
        onGenerateWithChoices={() =>
          runGenerate(buildClarificationAnswers(clarificationRound, false))
        }
        onBack={() => {
          setClarificationRound(null);
          setErrorMessage(null);
        }}
      />
    );
  }

  // Step 1 — Clean, Spacious Spec & Key Input
  return (
    <div className="animate-step-in mx-auto max-w-3xl space-y-7">
      <div className="space-y-1.5">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">
          New Project
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Describe what you want to build
        </h1>
        <p className="text-sm text-muted-foreground">
          Paste your idea or upload a spec document. Every project and uploaded
          file is saved to your account automatically.
        </p>
      </div>

      {/* Compact AI Provider & Key Bar */}
      <Card className="bg-card">
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <KeyRound className="h-3.5 w-3.5 text-primary" />
              <span>AI Provider</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {AI_PROVIDER_LIST.map((item) => {
                const isSelected = provider === item.id;
                const hasSaved = savedKeys.some((k) => k.provider === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectProvider(item.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                      isSelected
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span>{item.name}</span>
                    {hasSaved && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-primary"
                        title="Saved key available"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {usingVaultKey && savedKeyForProvider ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-accent/50 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-accent-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Using saved encrypted key{" "}
                  <code className="font-mono font-semibold">
                    {savedKeyForProvider.keyHint}
                  </code>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUseOneTimeKey(true)}
                className="cursor-pointer text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Use a one-time key instead
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="password"
                  value={sessionApiKey}
                  onChange={(e) => setSessionApiKey(e.target.value)}
                  placeholder={`Paste your ${providerMeta.name} key (${providerMeta.keyPrefixHint})`}
                  autoComplete="off"
                  className="h-11 flex-1 rounded-lg border border-input bg-background px-3.5 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-sm"
                />
                <a
                  href={providerMeta.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span>Get key</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={saveKeyToVault}
                  onClick={() => setSaveKeyToVault((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-2.5 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                      saveKeyToVault
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background",
                    )}
                  >
                    {saveKeyToVault && <Check className="h-3 w-3" />}
                  </span>
                  <span>Save encrypted to my account for next time</span>
                </button>

                {savedKeyForProvider && (
                  <button
                    type="button"
                    onClick={() => setUseOneTimeKey(false)}
                    className="cursor-pointer text-xs text-primary hover:underline"
                  >
                    Use saved key ({savedKeyForProvider.keyHint})
                  </button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Spec Card */}
      <Card className="bg-card">
        <CardContent className="space-y-4 p-5">
          {/* Upload Row */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.pdf,.md,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleFileUpload(file);
                  }
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="h-9"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Reading file…
                  </>
                ) : (
                  <>
                    <FileUp className="h-3.5 w-3.5" />
                    Upload .docx, .pdf, .md, .txt
                  </>
                )}
              </Button>

              {sourceFileName && (
                <Badge variant="default" className="gap-1.5 font-mono text-[11px]">
                  <span className="max-w-[180px] truncate">
                    {sourceFileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSourceFileName(null);
                      setSourceFileKey(null);
                      setSourceFileSize(null);
                    }}
                    className="cursor-pointer opacity-80 hover:opacity-100"
                    aria-label="Clear uploaded file"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Try:</span>
              {SAMPLE_SPECS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    setSpecText(sample.specText);
                    setSourceFileName(null);
                    setSourceFileKey(null);
                    setSourceFileSize(null);
                  }}
                  className="cursor-pointer rounded-md border border-border bg-secondary/40 px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  {sample.title}
                </button>
              ))}
            </div>
          </div>

          {/* Spacious Textarea */}
          <textarea
            value={specText}
            onChange={(e) => setSpecText(e.target.value)}
            rows={10}
            placeholder="Describe your app idea, who uses it, core workflows, and any preferred tech stack or integrations…"
            className="w-full resize-y rounded-xl border border-input bg-background p-4 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
          />

          {/* Collapsible Defaults Override */}
          <div className="border-t border-border pt-3">
            <button
              type="button"
              onClick={() => setShowDefaults((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <span>
                Project defaults:{" "}
                <strong className="text-foreground">
                  {
                    BUILDER_PROFILE_LIST.find((b) => b.id === builderProfile)
                      ?.shortLabel
                  }
                </strong>{" "}
                ·{" "}
                <strong className="text-foreground">
                  {agentTargets.length} coding{" "}
                  {agentTargets.length === 1 ? "tool" : "tools"}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1">
                {showDefaults ? "Hide" : "Customize"}
                {showDefaults ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {showDefaults && (
              <div className="mt-4 space-y-4 rounded-xl border border-border bg-background/60 p-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    Experience Level
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {BUILDER_PROFILE_LIST.map((profile) => {
                      const active = builderProfile === profile.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          onClick={() => setBuilderProfile(profile.id)}
                          className={cn(
                            "cursor-pointer rounded-lg border p-3 text-left transition-colors",
                            active
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-card text-muted-foreground hover:text-foreground",
                          )}
                        >
                          <div className="text-xs font-semibold text-foreground">
                            {profile.shortLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">
                    AI Coding Tools
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {AGENT_TARGET_LIST.map((tool) => {
                      const active = agentTargets.includes(tool.id);
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => toggleAgentTarget(tool.id)}
                          className={cn(
                            "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                            active
                              ? "border-primary bg-accent text-accent-foreground"
                              : "border-border bg-card text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <span>{tool.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      {/* Clean Action Footer */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          disabled={isBusy || specText.trim().length < 20}
          onClick={() => runGenerate([])}
          className="h-11 w-full sm:w-auto"
        >
          <Sparkles className="h-4 w-4" />
          Skip Questions &amp; Generate Now
        </Button>

        <Button
          type="button"
          size="lg"
          disabled={isBusy || specText.trim().length < 20}
          onClick={() => runAnalyze(1)}
          className="h-11 w-full sm:w-auto"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {busyLabel}
            </>
          ) : (
            <>
              Analyze Idea
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
