"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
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
  GROQ_SPEC_BUDGET,
  buildGroqCondensePrompt,
  estimateSpecBudget,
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
import {
  CUSTOM_OPTION_ID,
  type ClarificationSelections,
} from "@/components/wizard/types";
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
  rejectedOptions?: string[];
  isCustomOverride?: boolean;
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
  const [setupStepIndex, setSetupStepIndex] = useState<0 | 1 | 2>(0);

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
  const [baseUrlOverride, setBaseUrlOverride] = useState("");
  const [showModelOverride, setShowModelOverride] = useState(false);
  const [saveKeyToVault, setSaveKeyToVault] = useState(false);
  const [showKeyGuide, setShowKeyGuide] = useState(false);
  const [savingSetup, setSavingSetup] = useState(false);

  // Step 02 spec, optional design inspiration & uploaded document state
  const [specText, setSpecText] = useState("");
  const [copiedCondensePrompt, setCopiedCondensePrompt] = useState(false);
  const [inspirationText, setInspirationText] = useState("");
  const [showInspiration, setShowInspiration] = useState(false);
  const [sourceFileName, setSourceFileName] = useState<string | null>(null);
  const [sourceFileKey, setSourceFileKey] = useState<string | null>(null);
  const [sourceFileSize, setSourceFileSize] = useState<number | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Step 03 clarification state
  const [clarificationRound, setClarificationRound] =
    useState<ClarificationRound | null>(null);
  const [roundOneAnswers, setRoundOneAnswers] = useState<ClarificationAnswer[]>(
    [],
  );
  const [selections, setSelections] = useState<ClarificationSelections>({});
  const [globalOverrideNote, setGlobalOverrideNote] = useState("");

  // Busy & progress states
  const [isBusy, setIsBusy] = useState(false);
  const [busyMode, setBusyMode] = useState<
    "analyze-r1" | "analyze-r2" | "generate" | null
  >(null);
  const [busyStageIndex, setBusyStageIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const savedKeyForProvider = savedKeys.find((k) => k.provider === provider);
  const usingVaultKey = Boolean(savedKeyForProvider) && !useOneTimeKey;
  const hasReadyKey = usingVaultKey || sessionApiKey.trim().length >= 8;
  const providerMeta = AI_PROVIDERS[provider];
  const isGroqFreeProvider =
    provider === "groq" && baseUrlOverride.trim().length === 0;
  const specBudget = estimateSpecBudget(specText);

  async function handleCopyCondensePrompt() {
    try {
      await navigator.clipboard.writeText(buildGroqCondensePrompt());
      setCopiedCondensePrompt(true);
      setTimeout(() => setCopiedCondensePrompt(false), 2500);
    } catch {
      // Clipboard API unavailable
    }
  }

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
      if (res.status === 413) {
        throw new Error(
          "File is too large for upload (max 4 MB). Please upload a smaller file or paste the text directly.",
        );
      }
      const data = await safeParseResponseJson<{
        text?: string;
        fileName?: string;
        storageKey?: string | null;
        fileSize?: number;
        error?: string;
      }>(res);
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
    | { provider: AiProviderId; useSavedKey: true; model?: string; baseUrl?: string }
    | { provider: AiProviderId; apiKey: string; model?: string; baseUrl?: string }
    | null
  > {
    const trimmedModel = modelOverride.trim() || undefined;
    const trimmedBaseUrl = baseUrlOverride.trim() || undefined;

    if (usingVaultKey) {
      return {
        provider,
        useSavedKey: true,
        ...(trimmedModel ? { model: trimmedModel } : {}),
        ...(trimmedBaseUrl ? { baseUrl: trimmedBaseUrl } : {}),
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
            ...(trimmedBaseUrl ? { baseUrl: trimmedBaseUrl } : {}),
          };
        }
      }
    }

    return {
      provider,
      apiKey: trimmed,
      ...(trimmedModel ? { model: trimmedModel } : {}),
      ...(trimmedBaseUrl ? { baseUrl: trimmedBaseUrl } : {}),
    };
  }

  function buildClarificationAnswers(
    round: ClarificationRound,
    useRecommendationsOnly = false,
    includeGlobalNote = false,
  ): ClarificationAnswer[] {
    const mapped: ClarificationAnswer[] = round.questions.map((q) => {
      const recommended = q.options.find((o) => o.recommended) ?? q.options[0]!;
      const selection = selections[q.id];
      const custom = useRecommendationsOnly
        ? ""
        : (selection?.customText?.trim() ?? "");

      if (!useRecommendationsOnly && selection?.optionId === CUSTOM_OPTION_ID) {
        return {
          questionId: q.id,
          topic: q.topic,
          question: q.question,
          selectedOptionLabel: custom || "Custom preference",
          ...(custom ? { customAnswer: custom } : {}),
          rejectedOptions: q.options.map((o) => o.label),
          isCustomOverride: true,
        };
      }

      const chosen = useRecommendationsOnly
        ? recommended
        : (q.options.find((o) => o.id === selection?.optionId) ?? recommended);
      const rejected = q.options
        .filter((o) => o.id !== chosen.id)
        .map((o) => o.label);

      return {
        questionId: q.id,
        topic: q.topic,
        question: q.question,
        selectedOptionLabel: chosen.label,
        ...(rejected.length > 0 ? { rejectedOptions: rejected } : {}),
      };
    });

    const trimmedNote = globalOverrideNote.trim();
    if (includeGlobalNote && trimmedNote.length > 0) {
      mapped.push({
        questionId: "global-user-override",
        topic: "Additional User Override",
        question:
          "Explicit user override / instruction that must outrank any conflicting spec detail",
        selectedOptionLabel: trimmedNote,
        customAnswer: trimmedNote,
        isCustomOverride: true,
      });
    }

    return mapped;
  }

  useEffect(() => {
    if (!isBusy || !busyMode) {
      setBusyStageIndex(0);
      return;
    }

    setBusyStageIndex(0);
    const delays =
      busyMode === "generate" ? [1800, 4200, 7500] : [1400, 3200];
    const timers = delays.map((ms, idx) =>
      window.setTimeout(() => {
        setBusyStageIndex(idx + 1);
      }, ms),
    );

    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [isBusy, busyMode]);

  async function safeParseResponseJson<T>(res: Response): Promise<T> {
    const raw = await res.text();
    try {
      return JSON.parse(raw) as T;
    } catch {
      if (res.status === 504 || raw.toLowerCase().includes("timeout")) {
        throw new Error(
          "The AI provider took too long to respond. Please tap Continue again.",
        );
      }
      throw new Error(
        "The server returned an unexpected response. Please try again in a few seconds.",
      );
    }
  }

  async function fetchWithClientTimeout(
    url: string,
    init: RequestInit,
    timeoutMs = 125_000,
  ): Promise<Response> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch (err) {
      if (
        timedOut ||
        (err instanceof Error &&
          (err.name === "AbortError" ||
            err.message.toLowerCase().includes("abort")))
      ) {
        throw new Error(
          "The AI provider took too long to respond and the request timed out. Please tap Continue again.",
        );
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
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
    setBusyMode(roundNumber === 2 ? "analyze-r2" : "analyze-r1");
    setErrorMessage(null);

    try {
      const credentials = await resolveCredentialsPayload();
      if (!credentials) {
        setIsBusy(false);
        setBusyMode(null);
        return;
      }

      const res = await fetchWithClientTimeout("/api/analyze", {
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
      const data = await safeParseResponseJson<
        ClarificationRound & { error?: string }
      >(res);
      if (!res.ok) {
        throw new Error(data.error || "Could not analyze specification.");
      }

      if (roundNumber === 1) {
        setRoundOneAnswers([]);
        setGlobalOverrideNote("");
      } else if (previousAnswers) {
        setRoundOneAnswers(previousAnswers);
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

      const res = await fetchWithClientTimeout("/api/generate", {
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
      const data = await safeParseResponseJson<{
        projectId?: string | null;
        error?: string;
      }>(res);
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
                Quick setup
              </h1>
              <p className="text-sm text-muted-foreground">
                Pick your experience level, coding tool, and AI key—or tap the
                1-click button to jump ahead.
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
                ? "Use Saved Setup"
                : "1-Click Recommended Setup"}
            </Button>
          </div>

          {/* Slim 1-at-a-time Setup Stepper */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono font-semibold text-foreground">
                Setup {setupStepIndex + 1} of 3
              </span>
              <span>
                {setupStepIndex === 0
                  ? "Experience Level"
                  : setupStepIndex === 1
                    ? "AI Coding Tool(s)"
                    : "AI Provider & Key"}
              </span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${((setupStepIndex + 1) / 3) * 100}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { idx: 0 as const, num: "01", label: "Level" },
                  { idx: 1 as const, num: "02", label: "Tool" },
                  { idx: 2 as const, num: "03", label: "AI Key" },
                ] as const
              ).map((item) => {
                const isActive = setupStepIndex === item.idx;
                const isDone = setupStepIndex > item.idx;
                return (
                  <button
                    key={item.num}
                    type="button"
                    onClick={() => setSetupStepIndex(item.idx)}
                    className={cn(
                      "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors",
                      isActive
                        ? "border-primary bg-accent text-accent-foreground"
                        : isDone
                          ? "border-border bg-card text-foreground hover:border-primary/40"
                          : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span className="font-mono text-[10px]">{item.num}</span>
                    <span className="truncate">{item.label}</span>
                    {isDone && (
                      <Check className="h-3 w-3 shrink-0 text-primary" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Setup Card (1 of 3 at a time) */}
          {setupStepIndex === 0 && (
            <Card className="animate-step-in bg-card">
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-foreground sm:text-lg">
                    How technical should your setup be?
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Controls how we explain choices and write your starter guide.
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  {BUILDER_PROFILE_LIST.map((profile) => {
                    const selected = builderProfile === profile.id;
                    const compactHint =
                      profile.id === "first-time"
                        ? "Plain English, zero jargon"
                        : profile.id === "intermediate"
                          ? "Plain English + key tech terms"
                          : "Concise technical trade-offs";

                    return (
                      <button
                        key={profile.id}
                        type="button"
                        onClick={() => setBuilderProfile(profile.id)}
                        className={cn(
                          "interactive-card flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background/70 px-4 py-3.5 text-left",
                          selected && "interactive-card-selected",
                        )}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {profile.shortLabel}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {compactHint}
                          </p>
                        </div>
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
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {setupStepIndex === 1 && (
            <Card className="animate-step-in bg-card">
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                      Which AI coding tool(s) do you use?
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      We generate matching rule files and slash skills for every
                      tool you select.
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    Multi-select
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {AGENT_TARGET_LIST.map((tool) => {
                    const active = agentTargets.includes(tool.id);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => toggleAgentTarget(tool.id)}
                        className={cn(
                          "interactive-card flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border border-border bg-background/70 px-3.5 py-3 text-left",
                          active && "interactive-card-selected",
                        )}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-xs font-semibold text-foreground sm:text-sm">
                            {tool.name}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            {tool.shortHint}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border",
                          )}
                        >
                          {active && <Check className="h-2.5 w-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          {setupStepIndex === 2 && (
            <Card className="animate-step-in bg-card">
              <CardContent className="space-y-4 p-4 sm:p-6">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-foreground sm:text-lg">
                    Connect your AI key
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Your key runs directly from your browser session and is
                    never logged.
                  </p>
                </div>

                {/* Clean 2-tier mobile-first provider selector */}
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Free key (no credit card)
                      </span>
                      <span className="font-mono text-[10px] text-primary">
                        Free tier
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-border bg-background/70 p-1">
                      {AI_PROVIDER_LIST.filter(
                        (item) => item.featuredForBeginners,
                      ).map((item) => {
                        const isSelected = provider === item.id;
                        const hasSaved = savedKeys.some(
                          (k) => k.provider === item.id,
                        );
                        const label = `Groq (Free · best under ~${GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words)`;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectProvider(item.id)}
                            className={cn(
                              "flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                              isSelected
                                ? "bg-card font-semibold text-foreground shadow-2xs ring-1 ring-primary/40"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <span className="truncate">{label}</span>
                            {hasSaved && (
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                                title="Saved key available"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Paid keys (smarter questions &amp; large PRDs)
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground">
                        No word cap
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {AI_PROVIDER_LIST.filter(
                        (item) => !item.featuredForBeginners,
                      ).map((item) => {
                        const isSelected = provider === item.id;
                        const hasSaved = savedKeys.some(
                          (k) => k.provider === item.id,
                        );
                        const shortName =
                          item.id === "openai"
                            ? "ChatGPT (OpenAI)"
                            : "Claude (Anthropic)";

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectProvider(item.id)}
                            className={cn(
                              "flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                              isSelected
                                ? "border-primary/45 bg-accent font-semibold text-accent-foreground"
                                : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <span className="truncate">{shortName}</span>
                            {hasSaved && (
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                                title="Saved key available"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {usingVaultKey && savedKeyForProvider ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-accent/55 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2 text-accent-foreground">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>
                        Saved key{" "}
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
                      Change
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative">
                      <input
                        type={showKey ? "text" : "password"}
                        value={sessionApiKey}
                        onChange={(e) => setSessionApiKey(e.target.value)}
                        placeholder={`Paste ${providerMeta.name} key (${providerMeta.keyPrefixHint})`}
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

                    {showModelOverride && (
                      <div className="space-y-2 rounded-lg border border-border bg-background/60 p-3">
                        <input
                          type="text"
                          value={modelOverride}
                          onChange={(e) => setModelOverride(e.target.value)}
                          placeholder="Custom model ID (optional — auto-selected by default)"
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                        />
                        <input
                          type="url"
                          value={baseUrlOverride}
                          onChange={(e) => setBaseUrlOverride(e.target.value)}
                          placeholder="Custom OpenAI-compatible URL (optional — e.g. FreeLLMAPI / Ollama)"
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={saveKeyToVault}
                        onClick={() => setSaveKeyToVault((prev) => !prev)}
                        className="inline-flex cursor-pointer items-center gap-2 text-left text-muted-foreground transition-colors hover:text-foreground"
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
                        <span>Save encrypted for next time</span>
                      </button>

                      <div className="flex items-center gap-3">
                        {savedKeyForProvider && (
                          <button
                            type="button"
                            onClick={() => setUseOneTimeKey(false)}
                            className="cursor-pointer font-medium text-primary hover:underline"
                          >
                            Use saved ({savedKeyForProvider.keyHint})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setShowModelOverride((prev) => !prev)
                          }
                          className="cursor-pointer text-muted-foreground hover:text-foreground"
                        >
                          {showModelOverride ? "Hide advanced" : "Advanced"}
                        </button>
                      </div>
                    </div>

                    {/* Compact 1-line Free Key Helper (expands only on click) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
                      <a
                        href={providerMeta.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      >
                        {providerMeta.featuredForBeginners
                          ? `Get a free ${providerMeta.name} key (no card)`
                          : `Get ${providerMeta.name} API key`}
                        <ExternalLink className="h-3 w-3" />
                      </a>

                      {providerMeta.featuredForBeginners && (
                        <button
                          type="button"
                          onClick={() => setShowKeyGuide((prev) => !prev)}
                          className="inline-flex cursor-pointer items-center gap-1 text-muted-foreground hover:text-foreground"
                        >
                          <span>{showKeyGuide ? "Hide steps" : "How?"}</span>
                          {showKeyGuide ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {providerMeta.featuredForBeginners && showKeyGuide && (
                      <ol className="space-y-1.5 rounded-lg border border-border bg-background/70 p-3 text-xs text-muted-foreground">
                        <li>
                          1. Sign in at Groq Console via the link above (Google or GitHub).
                        </li>
                        <li>
                          2. Tap <strong className="text-foreground">Create API Key</strong> and copy the{" "}
                          <code className="font-mono text-foreground">gsk_…</code> key.
                        </li>
                        <li>
                          3. Paste it above—free tier runs in 1–2 seconds with no card (best for specs up to ~{GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words).
                        </li>
                      </ol>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Clean Setup Step Footer */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
            {setupStepIndex > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setSetupStepIndex((prev) =>
                    prev === 2 ? 1 : 0,
                  )
                }
                className="h-11 w-full sm:h-10 sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}

            {setupStepIndex < 2 ? (
              <Button
                type="button"
                size="lg"
                onClick={() =>
                  setSetupStepIndex((prev) =>
                    prev === 0 ? 1 : 2,
                  )
                }
                className="h-11 w-full sm:w-auto"
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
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
                    Saving…
                  </>
                ) : (
                  <>
                    Continue to Your Idea
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 02 — YOUR APP IDEA / SPEC UPLOAD                               */}
      {/* =================================================================== */}
      {step === "idea" && (
        <div key="step-idea" className="animate-step-in space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <p className="font-mono text-xs uppercase tracking-widest text-primary">
                02 · Your Idea
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                What do you want to build?
              </h1>
              <p className="text-sm text-muted-foreground">
                Write a few sentences or upload a document.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setStep("setup")}
              className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:border-[var(--border-strong)] hover:text-foreground sm:self-auto"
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
              <CardContent className="space-y-2.5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                    Paste your {providerMeta.name} key to continue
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
            <CardContent className="space-y-3.5 p-4 sm:p-5">
              {/* Upload + Compact Sample Chips */}
              <div className="flex flex-wrap items-center justify-between gap-2">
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
                    className="h-8 text-xs"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        Reading…
                      </>
                    ) : (
                      <>
                        <FileUp className="h-3.5 w-3.5 text-primary" />
                        Upload doc
                      </>
                    )}
                  </Button>

                  {sourceFileName && (
                    <Badge
                      variant="default"
                      className="gap-1.5 font-mono text-[11px]"
                    >
                      <span className="max-w-[160px] truncate">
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
                    Try:
                  </span>
                  {SAMPLE_SPECS.map((sample) => {
                    const shortLabel =
                      sample.id === "hospital-management"
                        ? "Clinic App"
                        : sample.id === "church-community-insforge"
                          ? "Community Hub"
                          : "Invoice API";
                    return (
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
                        className="cursor-pointer rounded-md border border-border bg-secondary/50 px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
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
                  rows={8}
                  placeholder="Describe your app idea, who uses it, and the main things users do…"
                  className="w-full resize-y rounded-xl border border-input bg-background p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
                />
              )}

              {isGroqFreeProvider && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>
                      Groq free-tier guide: best under{" "}
                      <strong className="font-medium text-foreground">
                        {GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words
                      </strong>{" "}
                      (~{GROQ_SPEC_BUDGET.warningMaxTokens.toLocaleString()} tokens)
                    </span>
                    {specBudget.words > 0 && (
                      <span
                        className={cn(
                          "font-mono",
                          specBudget.exceedsGroqRecommended
                            ? "font-semibold text-amber-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {specBudget.words.toLocaleString()} words (~
                        {specBudget.estimatedTokens.toLocaleString()} est. tokens)
                      </span>
                    )}
                  </div>

                  {specBudget.exceedsGroqRecommended && (
                    <div className="space-y-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-100">
                      <p className="leading-relaxed">
                        <strong className="font-semibold">
                          Optional Groq size heads-up:
                        </strong>{" "}
                        Your spec is{" "}
                        <strong>
                          {specBudget.words.toLocaleString()} words (~
                          {specBudget.estimatedTokens.toLocaleString()} tokens)
                        </strong>
                        . Groq&apos;s free tier has a 12K tokens/minute cap across prompt + blueprint output, so specs under{" "}
                        <strong>
                          {GROQ_SPEC_BUDGET.recommendedMaxWords.toLocaleString()}–
                          {GROQ_SPEC_BUDGET.warningMaxWords.toLocaleString()} words
                        </strong>{" "}
                        give the cleanest results. You can still continue as-is, condense it with your spec agent, or switch to{" "}
                        <strong>ChatGPT (OpenAI)</strong> or{" "}
                        <strong>Claude</strong> for unlimited large PRDs.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyCondensePrompt()}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/20 px-2.5 py-1.5 font-semibold text-amber-50 transition-colors hover:bg-amber-500/30"
                        >
                          {copiedCondensePrompt ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Copied condense prompt!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy condense prompt for your agent
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSetupStepIndex(2);
                            setStep("setup");
                          }}
                          className="shrink-0 cursor-pointer rounded-lg border border-amber-400/30 bg-transparent px-2.5 py-1.5 font-medium text-amber-100 transition-colors hover:bg-amber-500/15"
                        >
                          Switch to OpenAI / Claude
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Progressive Disclosure for Optional Design Inspiration */}
              {!showInspiration && inspirationText.trim().length === 0 ? (
                <button
                  type="button"
                  onClick={() => setShowInspiration(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <Palette className="h-3.5 w-3.5 text-primary" />
                  <span>
                    + Add design inspiration link or style notes (optional)
                  </span>
                </button>
              ) : (
                <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="design-inspiration-input"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                    >
                      <Palette className="h-3.5 w-3.5 text-primary" />
                      Design Inspiration (Optional)
                    </label>
                    {inspirationText.trim().length === 0 && (
                      <button
                        type="button"
                        onClick={() => setShowInspiration(false)}
                        className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                      >
                        Hide
                      </button>
                    )}
                  </div>
                  <textarea
                    id="design-inspiration-input"
                    value={inspirationText}
                    onChange={(e) => setInspirationText(e.target.value)}
                    rows={2}
                    disabled={isBusy}
                    placeholder={
                      "Paste 1–2 reference URLs (e.g. https://linear.app) or describe colors & feel…"
                    }
                    className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/55 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
                  />
                </div>
              )}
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

            <Button
              type="button"
              size="lg"
              disabled={isBusy || specText.trim().length < 20}
              onClick={() => void runAnalyze(1)}
              className="h-11 w-full sm:w-auto"
            >
              {isBusy &&
              (busyMode === "analyze-r1" || busyMode === "analyze-r2") ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Idea…
                </>
              ) : (
                <>
                  Continue to Quick Choices
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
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
          globalOverrideNote={globalOverrideNote}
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
                optionId: CUSTOM_OPTION_ID,
                customText: text,
              },
            }))
          }
          onChangeGlobalOverrideNote={setGlobalOverrideNote}
          onAcceptAllAndGenerate={() =>
            void runGenerate([
              ...(clarificationRound.roundNumber === 2 ? roundOneAnswers : []),
              ...buildClarificationAnswers(clarificationRound, true, true),
            ])
          }
          onRunSecondRound={() =>
            void runAnalyze(
              2,
              buildClarificationAnswers(clarificationRound, false, false),
            )
          }
          onGenerateWithChoices={() =>
            void runGenerate([
              ...(clarificationRound.roundNumber === 2 ? roundOneAnswers : []),
              ...buildClarificationAnswers(clarificationRound, false, true),
            ])
          }
          onBack={() => {
            setStep("idea");
            setErrorMessage(null);
          }}
        />
      )}

      {/* Centered Animated Step-Progress Pop-up Modal */}
      {isBusy && busyMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-xs"
        >
          {(() => {
            const modalConfig =
              busyMode === "analyze-r1"
                ? {
                    eyebrow: "Analyzing Idea",
                    title: "Mapping your project choices…",
                    subtitle:
                      "Reading your idea and preparing focused multiple-choice cards.",
                    steps: [
                      "Reading your app specification & setup",
                      "Spotting key stack & product decisions",
                      "Building focused choice cards",
                    ],
                  }
                : busyMode === "analyze-r2"
                  ? {
                      eyebrow: "Tailoring Round 2",
                      title: "Adapting follow-ups to your stack…",
                      subtitle:
                        "Using your Round 1 picks to check for any stack-specific details.",
                      steps: [
                        "Locking in your Round 1 stack choices",
                        "Checking auth, data & workflow details",
                        "Preparing tailored follow-up cards",
                      ],
                    }
                  : {
                      eyebrow: "Generating Workspace",
                      title: "Building your Graph Engineering setup…",
                      subtitle:
                        "Crafting your custom docs, slash skills, and verification rules.",
                      steps: [
                        "Locking in your stack & custom choices",
                        "Drafting AGENTS.md, context docs & skills",
                        "Running Stage C consistency validation",
                        "Saving workspace to your account",
                      ],
                    };

            const progressPct = Math.min(
              92,
              Math.round(((busyStageIndex + 1) / modalConfig.steps.length) * 90),
            );

            return (
              <Card className="animate-step-in w-full max-w-md overflow-hidden border-primary/35 bg-card shadow-xl">
                <div className="h-1.5 w-full bg-secondary">
                  <div
                    className="h-full bg-primary transition-all duration-700 ease-out"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <CardContent className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/35 bg-accent text-primary">
                      <Sparkles className="h-5 w-5 animate-pulse" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-primary">
                        {modalConfig.eyebrow}
                      </p>
                      <h2 className="text-base font-semibold tracking-tight text-foreground">
                        {modalConfig.title}
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {modalConfig.subtitle}
                      </p>
                    </div>
                  </div>

                  <ol className="space-y-2">
                    {modalConfig.steps.map((label, idx) => {
                      const isDone = idx < busyStageIndex;
                      const isCurrent = idx === busyStageIndex;
                      return (
                        <li
                          key={label}
                          className={cn(
                            "flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-all duration-300",
                            isCurrent
                              ? "border-primary/35 bg-accent/60 font-medium text-foreground"
                              : isDone
                                ? "border-border/60 bg-background/50 text-muted-foreground"
                                : "border-transparent bg-transparent text-muted-foreground/60",
                          )}
                        >
                          {isDone ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                          ) : isCurrent ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                          ) : (
                            <span className="mx-1 h-2 w-2 shrink-0 rounded-full bg-border" />
                          )}
                          <span>{label}</span>
                        </li>
                      );
                    })}
                  </ol>
                </CardContent>
              </Card>
            );
          })()}
        </div>
      )}
    </div>
  );
}
