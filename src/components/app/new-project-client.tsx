"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  Pencil,
  SlidersHorizontal,
  Sparkles,
  X,
  Zap,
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
import { SAMPLE_SPECS } from "@/ingest/sample-specs";
import { StepClarify } from "@/components/wizard/step-clarify";
import type { ClarificationSelections } from "@/components/wizard/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { SavedApiKeySummary } from "@/lib/insforge/vault";

interface ClarificationAnswer {
  questionId: string;
  topic: string;
  question: string;
  selectedOptionLabel: string;
  customAnswer?: string;
}

type FlowStep = "setup" | "idea" | "clarify";

const FLOW_STEPS: readonly {
  id: FlowStep | "workspace";
  number: string;
  label: string;
  shortLabel: string;
}[] = [
  { id: "setup", number: "01", label: "Setup", shortLabel: "Setup" },
  { id: "idea", number: "02", label: "Your Idea", shortLabel: "Idea" },
  { id: "clarify", number: "03", label: "Quick Choices", shortLabel: "Choices" },
  {
    id: "workspace",
    number: "04",
    label: "Preview & Download",
    shortLabel: "Download",
  },
];

interface NewProjectClientProps {
  initialFullName: string;
  onboardingCompleted: boolean;
  defaultBuilderProfile: BuilderProfileId;
  defaultAgentTargets: AgentTargetId[];
  defaultProvider: AiProviderId;
  initialSavedKeys: SavedApiKeySummary[];
}

export function NewProjectClient({
  initialFullName,
  onboardingCompleted,
  defaultBuilderProfile,
  defaultAgentTargets,
  defaultProvider,
  initialSavedKeys,
}: NewProjectClientProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Step state — always starts at Step 01 Setup so beginners never miss onboarding,
  // with a 1-click fast-track button right at the top!
  const [step, setStep] = useState<FlowStep>("setup");

  // Inline real-name editor (in case OAuth imported a nickname)
  const [displayName, setDisplayName] = useState(initialFullName);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(initialFullName);
  const [savingName, setSavingName] = useState(false);

  // Step 01 preferences
  const [builderProfile, setBuilderProfile] = useState<BuilderProfileId>(
    defaultBuilderProfile,
  );
  const [agentTargets, setAgentTargets] = useState<AgentTargetId[]>(
    defaultAgentTargets.length > 0 ? defaultAgentTargets : ["t3-code", "codex"],
  );

  // Provider & API key state
  const [savedKeys, setSavedKeys] =
    useState<SavedApiKeySummary[]>(initialSavedKeys);
  const initialProvider =
    initialSavedKeys.find((k) => k.provider === defaultProvider)?.provider ??
    initialSavedKeys[0]?.provider ??
    defaultProvider;

  const [provider, setProvider] = useState<AiProviderId>(initialProvider);
  const [useOneTimeKey, setUseOneTimeKey] = useState(
    !initialSavedKeys.some((k) => k.provider === initialProvider),
  );
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [modelOverride, setModelOverride] = useState("");
  const [saveKeyToVault, setSaveKeyToVault] = useState(false);
  const [showGeminiGuide, setShowGeminiGuide] = useState(
    !initialSavedKeys.some((k) => k.provider === "google"),
  );
  const [savingSetup, setSavingSetup] = useState(false);

  // Step 02 spec, optional design inspiration & uploaded document state
  const [specText, setSpecText] = useState("");
  const [inspirationText, setInspirationText] = useState("");
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState<string | null>(null);
  const [sourceFileSize, setSourceFileSize] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Step 03 clarification state
  const [clarificationRound, setClarificationRound] =
    useState<ClarificationRound | null>(null);
  const [selections, setSelections] = useState<ClarificationSelections>({});

  // Busy & progress states
  const [isBusy, setIsBusy] = useState(false);
  const [busyMode, setBusyMode] = useState<"analyze" | "generate" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const savedKeyForProvider = savedKeys.find((k) => k.provider === provider);
  const usingVaultKey = Boolean(savedKeyForProvider) && !useOneTimeKey;
  const hasReadyKey = usingVaultKey || sessionApiKey.trim().length >= 8;
  const providerMeta = AI_PROVIDERS[provider];

  const activeStepIndex =
    step === "setup" ? 0 : step === "idea" ? 1 : 2;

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

  async function handleSaveRealName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed.length < 2) return;
    setSavingName(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: trimmed }),
      });
      if (res.ok) {
        setDisplayName(trimmed);
        setEditingName(false);
        router.refresh();
      }
    } finally {
      setSavingName(false);
    }
  }

  async function persistSetupAndAdvance(options?: {
    useRecommendedDefaults?: boolean;
  }) {
    setErrorMessage(null);
    setSavingSetup(true);

    const nextProfile = options?.useRecommendedDefaults
      ? ("first-time" as BuilderProfileId)
      : builderProfile;
    const nextTargets = options?.useRecommendedDefaults
      ? (["t3-code", "codex"] as AgentTargetId[])
      : agentTargets;

    if (options?.useRecommendedDefaults) {
      setBuilderProfile(nextProfile);
      setAgentTargets(nextTargets);
    }

    try {
      // Save vault key right away if the user pasted one and ticked "Save encrypted"
      if (!usingVaultKey && saveKeyToVault && sessionApiKey.trim().length >= 8) {
        const keyRes = await fetch("/api/keys", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            provider,
            apiKey: sessionApiKey.trim(),
            preferredModel: modelOverride.trim() || null,
          }),
        });
        if (keyRes.ok) {
          const data = (await keyRes.json()) as { key?: SavedApiKeySummary };
          if (data.key) {
            setSavedKeys((prev) => [
              data.key!,
              ...prev.filter((k) => k.provider !== data.key!.provider),
            ]);
            setUseOneTimeKey(false);
            setSessionApiKey("");
            setSaveKeyToVault(false);
          }
        }
      }

      // Persist default preferences in background so future sessions remember them
      void fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          builderProfile: nextProfile,
          defaultAgentTargets: nextTargets,
          preferredProvider: provider,
          onboardingCompleted: true,
        }),
      }).catch(() => undefined);

      setStep("idea");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingSetup(false);
    }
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
    | { provider: AiProviderId; useSavedKey: true; model?: string }
    | { provider: AiProviderId; apiKey: string; model?: string }
    | null
  > {
    const trimmedModel = modelOverride.trim() || undefined;

    if (usingVaultKey) {
      return {
        provider,
        useSavedKey: true,
        ...(trimmedModel ? { model: trimmedModel } : {}),
      };
    }

    const trimmed = sessionApiKey.trim();
    if (trimmed.length < 8) {
      setErrorMessage(
        `Please paste your ${providerMeta.name} API key (${providerMeta.keyPrefixHint}) to continue.`,
      );
      return null;
    }

    if (saveKeyToVault) {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: trimmed,
          preferredModel: trimmedModel ?? null,
        }),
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
          return {
            provider,
            useSavedKey: true,
            ...(trimmedModel ? { model: trimmedModel } : {}),
          };
        }
      }
    }

    return {
      provider,
      apiKey: trimmed,
      ...(trimmedModel ? { model: trimmedModel } : {}),
    };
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
    setBusyMode("analyze");
    setErrorMessage(null);

    try {
      const credentials = await resolveCredentialsPayload();
      if (!credentials) {
        setIsBusy(false);
        setBusyMode(null);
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
          inspirationText: inspirationText.trim() || undefined,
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
      setStep("clarify");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not analyze specification.",
      );
    } finally {
      setIsBusy(false);
      setBusyMode(null);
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
    setBusyMode("generate");
    setErrorMessage(null);

    try {
      const credentials = await resolveCredentialsPayload();
      if (!credentials) {
        setIsBusy(false);
        setBusyMode(null);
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
          inspirationText: inspirationText.trim() || undefined,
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
      setBusyMode(null);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* Guided 4-Step Progress Bar */}
      <nav
        aria-label="Project creation phases"
        className="grid grid-cols-4 gap-1.5 rounded-xl border border-border bg-card p-1.5 sm:gap-2 sm:p-2"
      >
        {FLOW_STEPS.map((item, idx) => {
          const isCurrent = idx === activeStepIndex;
          const isCompleted = idx < activeStepIndex;
          const canNavigate =
            (item.id === "setup" && activeStepIndex >= 0) ||
            (item.id === "idea" && activeStepIndex >= 1) ||
            (item.id === "clarify" && Boolean(clarificationRound));

          return (
            <button
              key={item.id}
              type="button"
              disabled={!canNavigate || isBusy}
              onClick={() => {
                if (item.id === "setup") setStep("setup");
                if (item.id === "idea") setStep("idea");
                if (item.id === "clarify" && clarificationRound) {
                  setStep("clarify");
                }
              }}
              className={cn(
                "flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-all sm:justify-start sm:gap-2.5 sm:px-3.5",
                isCurrent
                  ? "bg-accent font-semibold text-accent-foreground shadow-xs ring-1 ring-primary/35"
                  : isCompleted
                    ? "cursor-pointer text-foreground hover:bg-secondary/70"
                    : canNavigate
                      ? "cursor-pointer text-muted-foreground hover:text-foreground"
                      : "cursor-not-allowed text-muted-foreground/45",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px]",
                  isCurrent
                    ? "bg-primary text-primary-foreground font-bold"
                    : isCompleted
                      ? "bg-primary/20 text-primary"
                      : "border border-border text-muted-foreground",
                )}
              >
                {isCompleted ? <Check className="h-3 w-3" /> : item.number}
              </span>
              <span className="hidden truncate sm:inline">{item.label}</span>
              <span className="truncate text-[11px] sm:hidden">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Live Animated Skeleton Progress Overlay when AI is working */}
      {isBusy && busyMode && (
        <Card className="animate-step-in border-primary/35 bg-card">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-accent text-primary">
                <Loader2 className="h-4 w-4 animate-spin" />
              </span>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {busyMode === "analyze"
                    ? "Analyzing your app idea & spotting key decisions…"
                    : "Building, validating & saving your Graph Engineering workspace…"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {busyMode === "analyze"
                    ? "Preparing simple multiple-choice cards tailored to your experience level."
                    : "Generating AGENTS.md, context files, skills, running Stage C validation, and saving to your account."}
                </p>
              </div>
            </div>

            {busyMode === "analyze" ? (
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                {[0, 1].map((card) => (
                  <div
                    key={card}
                    className="space-y-3 rounded-xl border border-border bg-background/60 p-4"
                  >
                    <Skeleton className="h-4 w-3/4 rounded-md" />
                    <div className="space-y-2">
                      <Skeleton className="h-9 w-full rounded-lg" />
                      <Skeleton className="h-9 w-full rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid gap-3 pt-1 lg:grid-cols-[200px_1fr]">
                <div className="hidden space-y-2 rounded-xl border border-border bg-background/60 p-3 lg:block">
                  <Skeleton className="h-5 w-28 rounded-md" />
                  <Skeleton className="h-5 w-24 rounded-md" />
                  <Skeleton className="h-5 w-32 rounded-md" />
                  <Skeleton className="h-5 w-28 rounded-md" />
                </div>
                <div className="space-y-2.5 rounded-xl border border-border bg-background/60 p-4">
                  <Skeleton className="h-4 w-44 rounded-md" />
                  <Skeleton className="h-3 w-full rounded-md" />
                  <Skeleton className="h-3 w-5/6 rounded-md" />
                  <Skeleton className="h-3 w-3/4 rounded-md" />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* =================================================================== */}
      {/* STEP 01 — SETUP & BEGINNER SELECTION                                */}
      {/* =================================================================== */}
      {step === "setup" && (
        <div key="step-setup" className="animate-step-in space-y-8">
          {/* Header + Inline Real Name Editor + 1-Click Fast-Track */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-xs uppercase tracking-widest text-primary">
                  01 · Setup &amp; Preferences
                </p>
                {!editingName ? (
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(displayName);
                      setEditingName(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-secondary/50 px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span>Hi, {displayName}</span>
                    <Pencil className="h-2.5 w-2.5 text-primary" />
                  </button>
                ) : (
                  <form
                    onSubmit={(e) => void handleSaveRealName(e)}
                    className="inline-flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Your real full name"
                      className="h-7 rounded-md border border-primary bg-background px-2 text-xs text-foreground focus:outline-none"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={savingName}
                      className="h-7 px-2.5 text-[11px]"
                    >
                      {savingName ? "…" : "Save"}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="cursor-pointer p-1 text-muted-foreground hover:text-foreground"
                      aria-label="Cancel editing name"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Tailor GraphFlow to how you build
              </h1>
              <p className="max-w-2xl text-sm text-muted-foreground">
                Pick your experience level and AI coding tools so your generated
                setup speaks your language — or use the 1-click button to jump
                straight ahead.
              </p>
            </div>

            <Button
              type="button"
              variant="secondary"
              disabled={savingSetup}
              onClick={() =>
                void persistSetupAndAdvance({
                  useRecommendedDefaults: !onboardingCompleted,
                })
              }
              className="h-11 w-full shrink-0 sm:h-10 sm:w-auto"
            >
              <Zap className="h-4 w-4 text-primary" />
              {onboardingCompleted
                ? "Use Saved Setup & Continue"
                : "1-Click Recommended Setup"}
            </Button>
          </div>

          {/* 1. Experience Level Selection */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                1. Your Experience Level
              </h2>
              <Badge variant="outline">Shapes how your AI explains steps</Badge>
            </div>

            <div className="grid gap-3.5 md:grid-cols-3">
              {BUILDER_PROFILE_LIST.map((profile) => {
                const selected = builderProfile === profile.id;
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => setBuilderProfile(profile.id)}
                    className={cn(
                      "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-5 text-left",
                      selected && "interactive-card-selected",
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {profile.shortLabel}
                        </span>
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                            selected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border",
                          )}
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {profile.description}
                      </p>
                    </div>
                    <p className="mt-4 border-t border-border pt-3 text-[11px] font-medium text-accent-foreground">
                      {profile.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Target AI Coding Tools */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                2. Your AI Coding Tool(s)
              </h2>
              <span className="text-xs text-muted-foreground">
                Select one or more
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {AGENT_TARGET_LIST.map((tool) => {
                const active = agentTargets.includes(tool.id);
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => toggleAgentTarget(tool.id)}
                    className={cn(
                      "interactive-card flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 text-left",
                      active && "interactive-card-selected",
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {tool.name}
                        </span>
                        <Badge variant="mono" className="text-[10px]">
                          {tool.primaryInstructionFile}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {tool.tagline}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border",
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. AI Provider & API Key */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                3. AI Provider &amp; Key
              </h2>
              <Badge variant="default">
                {usingVaultKey ? "Encrypted Vault Active" : "Bring Your Own Key"}
              </Badge>
            </div>

            <Card className="bg-card">
              <CardContent className="space-y-5 p-5 sm:p-6">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {AI_PROVIDER_LIST.map((item) => {
                    const isSelected = provider === item.id;
                    const hasSaved = savedKeys.some(
                      (k) => k.provider === item.id,
                    );
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectProvider(item.id)}
                        className={cn(
                          "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5 text-left",
                          isSelected && "interactive-card-selected",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground sm:text-sm">
                            {item.name}
                          </span>
                          {item.featuredForBeginners ? (
                            <Badge variant="default" className="text-[10px]">
                              Free Tier
                            </Badge>
                          ) : hasSaved ? (
                            <span
                              className="h-2 w-2 rounded-full bg-primary"
                              title="Saved key available"
                            />
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          {item.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {usingVaultKey && savedKeyForProvider ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-accent/55 px-4 py-3 text-xs">
                    <div className="flex items-center gap-2 text-accent-foreground">
                      <Lock className="h-4 w-4 shrink-0 text-primary" />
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
                      className="cursor-pointer font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Use a different key
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_190px]">
                      <div className="relative">
                        <input
                          type={showKey ? "text" : "password"}
                          value={sessionApiKey}
                          onChange={(e) => setSessionApiKey(e.target.value)}
                          placeholder={`Paste ${providerMeta.name} API key (${providerMeta.keyPrefixHint})`}
                          autoComplete="off"
                          className="h-11 w-full rounded-lg border border-input bg-background pl-3.5 pr-10 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((prev) => !prev)}
                          aria-label={showKey ? "Hide API key" : "Show API key"}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-muted-foreground hover:text-foreground"
                        >
                          {showKey ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={modelOverride}
                        onChange={(e) => setModelOverride(e.target.value)}
                        placeholder={`Model (${providerMeta.defaultModel})`}
                        className="h-11 rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                      />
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
                          className="cursor-pointer text-xs font-medium text-primary hover:underline"
                        >
                          Use saved key ({savedKeyForProvider.keyHint})
                        </button>
                      )}
                    </div>

                    {/* 60-Second Free Gemini Key Guide for Beginners */}
                    {provider === "google" && (
                      <div className="rounded-xl border border-primary/25 bg-accent/50 p-4">
                        <button
                          type="button"
                          onClick={() => setShowGeminiGuide((prev) => !prev)}
                          className="flex w-full cursor-pointer items-center justify-between text-left"
                        >
                          <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                            <Sparkles className="h-3.5 w-3.5 text-primary" />
                            Need a free API key? 60-second Google AI Studio
                            guide (no credit card)
                          </span>
                          {showGeminiGuide ? (
                            <ChevronUp className="h-4 w-4 text-accent-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-accent-foreground" />
                          )}
                        </button>

                        {showGeminiGuide && (
                          <ol className="mt-3 grid gap-2.5 border-t border-primary/15 pt-3 text-xs sm:grid-cols-3">
                            <li className="rounded-lg border border-border bg-card p-3">
                              <span className="font-mono text-[11px] font-semibold text-primary">
                                STEP 1
                              </span>
                              <p className="mt-1 text-foreground">
                                Open Google AI Studio and sign in with Google.
                              </p>
                              <a
                                href={providerMeta.docsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                              >
                                Open AI Studio
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </li>
                            <li className="rounded-lg border border-border bg-card p-3">
                              <span className="font-mono text-[11px] font-semibold text-primary">
                                STEP 2
                              </span>
                              <p className="mt-1 text-foreground">
                                Click <strong>Create API Key</strong> and copy
                                the key starting with{" "}
                                <code className="font-mono">AIza</code>.
                              </p>
                            </li>
                            <li className="rounded-lg border border-border bg-card p-3">
                              <span className="font-mono text-[11px] font-semibold text-primary">
                                STEP 3
                              </span>
                              <p className="mt-1 text-foreground">
                                Paste it above (and tick save if you want 1-click
                                reuse next time).
                              </p>
                            </li>
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </section>

          <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {hasReadyKey
                ? "AI key ready — let's describe what you want to build."
                : "You can paste your API key now or on the next step before generating."}
            </p>

            <Button
              type="button"
              size="lg"
              disabled={savingSetup}
              onClick={() => void persistSetupAndAdvance()}
              className="h-11 w-full sm:w-auto"
            >
              {savingSetup ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Setup…
                </>
              ) : (
                <>
                  Continue to Step 02 · Your Idea
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 02 — YOUR APP IDEA / SPEC UPLOAD                               */}
      {/* =================================================================== */}
      {step === "idea" && (
        <div key="step-idea" className="animate-step-in space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">
                02 · Your App Idea
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Share what you want to build
              </h1>
              <p className="text-sm text-muted-foreground">
                Write a short description or upload a Word, PDF, Markdown, or
                text document. Everything is saved to your account.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep("setup")}
              className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-[var(--border-strong)] hover:text-foreground sm:self-auto"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>
                {
                  BUILDER_PROFILE_LIST.find((b) => b.id === builderProfile)
                    ?.shortLabel
                }{" "}
                · {providerMeta.name}
              </span>
            </button>
          </div>

          {/* Inline Key Reminder ONLY if user skipped entering a key in Step 01 */}
          {!hasReadyKey && (
            <Card className="border-primary/30 bg-card">
              <CardContent className="space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                    Paste your {providerMeta.name} API key to run analysis
                  </span>
                  <a
                    href={providerMeta.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    Get free key
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <input
                  type="password"
                  value={sessionApiKey}
                  onChange={(e) => setSessionApiKey(e.target.value)}
                  placeholder={`Paste ${providerMeta.name} key (${providerMeta.keyPrefixHint})`}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-xs"
                />
              </CardContent>
            </Card>
          )}

          <Card className="bg-card">
            <CardContent className="space-y-4 p-5 sm:p-6">
              {/* Upload + Sample Idea Chips */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
                    disabled={isUploading || isBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        Reading document…
                      </>
                    ) : (
                      <>
                        <FileUp className="h-3.5 w-3.5 text-primary" />
                        Upload .docx, .pdf, .md, .txt
                      </>
                    )}
                  </Button>

                  {sourceFileName && (
                    <Badge
                      variant="default"
                      className="gap-1.5 font-mono text-[11px]"
                    >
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
                  <span className="text-[11px] text-muted-foreground">
                    Sample ideas:
                  </span>
                  {SAMPLE_SPECS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setSpecText(sample.specText);
                        setSourceFileName(null);
                        setSourceFileKey(null);
                        setSourceFileSize(null);
                      }}
                      className="cursor-pointer rounded-md border border-border bg-secondary/50 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                    >
                      {sample.title}
                    </button>
                  ))}
                </div>
              </div>

              {isUploading ? (
                <div className="space-y-3 rounded-xl border border-border bg-background p-5">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : (
                <textarea
                  value={specText}
                  onChange={(e) => setSpecText(e.target.value)}
                  rows={11}
                  placeholder="Describe your app idea, who uses it, core workflows, and any preferred tech stack or integrations…"
                  className="w-full resize-y rounded-xl border border-input bg-background p-4 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                />
              )}

              {/* Optional Design Inspiration URLs or Style Notes (feeds /design-system) */}
              <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="design-inspiration-input"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-foreground"
                  >
                    <Palette className="h-3.5 w-3.5 text-primary" />
                    Design Inspiration URLs or Style Notes
                  </label>
                  <Badge variant="outline" className="text-[10px]">
                    Optional · Powers /design-system
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Paste 1–2 website or app links whose feel, contrast, and
                  motion you love—or leave blank for a tailored default design
                  system (skipped automatically for headless APIs &amp; CLIs).
                </p>
                <textarea
                  id="design-inspiration-input"
                  value={inspirationText}
                  onChange={(e) => setInspirationText(e.target.value)}
                  rows={2}
                  disabled={isBusy}
                  placeholder={
                    "https://linear.app\nCrisp 1px borders, warm daylight mode + obsidian dark mode, zero native dropdowns"
                  }
                  className="w-full resize-y rounded-lg border border-input bg-background px-3.5 py-2.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                />
              </div>
            </CardContent>
          </Card>

          {errorMessage && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => setStep("setup")}
              className="h-11 w-full sm:h-10 sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Setup
            </Button>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="secondary"
                disabled={isBusy || specText.trim().length < 20}
                onClick={() => void runGenerate([])}
                className="h-11 w-full sm:h-10 sm:w-auto"
              >
                <Zap className="h-4 w-4 text-primary" />
                Skip Choices &amp; Generate Now
              </Button>

              <Button
                type="button"
                size="lg"
                disabled={isBusy || specText.trim().length < 20}
                onClick={() => void runAnalyze(1)}
                className="h-11 w-full sm:w-auto"
              >
                {isBusy && busyMode === "analyze" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing Idea…
                  </>
                ) : (
                  <>
                    Continue to Step 03 · Choices
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 03 — QUICK CLARIFICATION CHOICES                               */}
      {/* =================================================================== */}
      {step === "clarify" && clarificationRound && (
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
            void runGenerate(
              buildClarificationAnswers(clarificationRound, true),
            )
          }
          onRunSecondRound={() =>
            void runAnalyze(
              2,
              buildClarificationAnswers(clarificationRound, false),
            )
          }
          onGenerateWithChoices={() =>
            void runGenerate(
              buildClarificationAnswers(clarificationRound, false),
            )
          }
          onBack={() => {
            setStep("idea");
            setErrorMessage(null);
          }}
        />
      )}
    </div>
  );
}
