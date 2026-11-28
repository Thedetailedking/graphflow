"use client";

import { useEffect, useState } from "react";
import type { ClarificationAnswer } from "@/ai/prompts";
import type { AiProviderId } from "@/ai/providers";
import {
  createBlueprintFromPreset,
  type AgentTargetId,
  type BuilderProfileId,
  type ClarificationRound,
  type StackPresetId,
} from "@/domain";
import { renderProjectBundle, validateGeneratedBundle } from "@/engine";
import { HeroLanding } from "./hero-landing";
import { StepClarify } from "./step-clarify";
import { StepOnboarding } from "./step-onboarding";
import { StepRegister } from "./step-register";
import { StepSpecInput } from "./step-spec-input";
import { StepWorkspace } from "./step-workspace";
import { TopNav } from "./top-nav";
import {
  loadApiKeyFromSession,
  loadDraftFromStorage,
  loadRegisteredLead,
  saveApiKeyToSession,
  saveDraftToStorage,
  saveRegisteredLead,
  type ClarificationSelections,
  type GeneratedWorkspaceState,
  type RegisteredLeadProfile,
  type WizardStep,
} from "./types";

function buildDefaultSelections(
  round: ClarificationRound,
): ClarificationSelections {
  const map: ClarificationSelections = {};
  for (const question of round.questions) {
    const rec =
      question.options.find((opt) => opt.recommended) ?? question.options[0];
    if (rec) {
      map[question.id] = { optionId: rec.id, customText: "" };
    }
  }
  return map;
}

const DEMO_SEED_META: Record<
  "nextjs-supabase" | "nextjs-insforge" | "python-fastapi",
  { projectName: string; tagline: string; overview: string }
> = {
  "nextjs-supabase": {
    projectName: "CareFlow Clinic",
    tagline: "Outpatient intake, scheduling, and visit charting portal",
    overview:
      "Multi-role clinic management web application for receptionists, doctors, nurses, and clinic administrators.",
  },
  "nextjs-insforge": {
    projectName: "GraceConnect Hub",
    tagline: "Church community directory, small groups, and volunteer rotas",
    overview:
      "Welcoming web portal built on Next.js and InsForge for church members, ministry leaders, and pastors.",
  },
  "python-fastapi": {
    projectName: "LedgerPulse API",
    tagline: "Headless signed-webhook ingestion and automated invoice service",
    overview:
      "Backend-only Python FastAPI service processing merchant webhooks with idempotency and exponential retry queues.",
  },
};

export function WorkflowGeneratorApp() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [step, setStep] = useState<WizardStep>("landing");
  const [registeredLead, setRegisteredLead] =
    useState<RegisteredLeadProfile | null>(null);

  const [builderProfile, setBuilderProfile] =
    useState<BuilderProfileId>("first-time");
  const [agentTargets, setAgentTargets] = useState<AgentTargetId[]>([
    "t3-code",
    "codex",
  ]);
  const [provider, setProvider] = useState<AiProviderId>("google");
  const [apiKey, setApiKey] = useState("");
  const [modelOverride, setModelOverride] = useState("");
  const [specText, setSpecText] = useState("");
  const [specFileName, setSpecFileName] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const [clarificationRound, setClarificationRound] =
    useState<ClarificationRound | null>(null);
  const [priorRoundAnswers, setPriorRoundAnswers] = useState<
    ClarificationAnswer[]
  >([]);
  const [selections, setSelections] = useState<ClarificationSelections>({});
  const [workspace, setWorkspace] = useState<GeneratedWorkspaceState | null>(
    null,
  );

  const [isBusy, setIsBusy] = useState(false);
  const [isTweaking, setIsTweaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [tweakError, setTweakError] = useState<string | null>(null);

  useEffect(() => {
    const draft = loadDraftFromStorage();
    if (draft) {
      if (draft.builderProfile) setBuilderProfile(draft.builderProfile);
      if (draft.agentTargets && draft.agentTargets.length > 0) {
        setAgentTargets(draft.agentTargets);
      }
      if (draft.provider) setProvider(draft.provider);
      if (typeof draft.modelOverride === "string") {
        setModelOverride(draft.modelOverride);
      }
      if (typeof draft.specText === "string") setSpecText(draft.specText);
      if (draft.specFileName !== undefined) setSpecFileName(draft.specFileName);
    }

    const savedLead = loadRegisteredLead();
    if (savedLead) setRegisteredLead(savedLead);

    const savedKey = loadApiKeyFromSession();
    if (savedKey) setApiKey(savedKey);

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveDraftToStorage({
      builderProfile,
      agentTargets,
      provider,
      modelOverride,
      specText,
      specFileName,
      updatedAt: Date.now(),
    });
  }, [
    hydrated,
    builderProfile,
    agentTargets,
    provider,
    modelOverride,
    specText,
    specFileName,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.remove("light");
      root.classList.add("dark");
    }
  }, [theme]);

  const hasApiKey = apiKey.trim().length >= 8;

  function handleStartGenerator() {
    setErrorMessage(null);
    if (registeredLead) {
      setStep("onboarding");
    } else {
      setStep("register");
    }
  }

  function handleLeadRegistered(lead: RegisteredLeadProfile) {
    saveRegisteredLead(lead);
    setRegisteredLead(lead);
    setStep("onboarding");
  }

  function handleChangeApiKey(nextKey: string) {
    setApiKey(nextKey);
    saveApiKeyToSession(nextKey);
  }

  function handleToggleAgentTarget(target: AgentTargetId) {
    setAgentTargets((prev) =>
      prev.includes(target)
        ? prev.length > 1
          ? prev.filter((id) => id !== target)
          : prev
        : [...prev, target],
    );
  }

  function openDemoForPreset(presetId: StackPresetId) {
    const meta =
      presetId === "nextjs-insforge"
        ? DEMO_SEED_META["nextjs-insforge"]
        : presetId === "python-fastapi"
          ? DEMO_SEED_META["python-fastapi"]
          : DEMO_SEED_META["nextjs-supabase"];

    const demoBlueprint = createBlueprintFromPreset({
      projectName: meta.projectName,
      tagline: meta.tagline,
      overview: meta.overview,
      presetId,
      builderProfile,
      agentTargets,
    });
    const bundle = renderProjectBundle(demoBlueprint);
    const validation = validateGeneratedBundle(bundle);
    setWorkspace({
      blueprint: demoBlueprint,
      bundle,
      validation,
      isDemoPreview: true,
    });
    setStep("workspace");
  }

  async function requestClarificationRound(
    roundNumber: 1 | 2,
    previousAnswers: ClarificationAnswer[],
  ) {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: {
            provider,
            apiKey: apiKey.trim(),
            ...(modelOverride.trim() ? { model: modelOverride.trim() } : {}),
          },
          specText,
          builderProfile,
          agentTargets,
          roundNumber,
          previousAnswers,
        }),
      });

      const data = (await response.json()) as ClarificationRound & {
        error?: string;
      };
      if (!response.ok) {
        setErrorMessage(
          data.error ?? "Failed to analyze your specification.",
        );
        return;
      }

      setPriorRoundAnswers(previousAnswers);
      setClarificationRound(data);
      setSelections(buildDefaultSelections(data));
      setStep("clarify");
    } catch {
      setErrorMessage("Network error while contacting the AI provider.");
    } finally {
      setIsBusy(false);
    }
  }

  async function runGeneration(answers: ClarificationAnswer[]) {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: {
            provider,
            apiKey: apiKey.trim(),
            ...(modelOverride.trim() ? { model: modelOverride.trim() } : {}),
          },
          specText,
          builderProfile,
          agentTargets,
          clarificationAnswers: answers,
        }),
      });

      const data = (await response.json()) as GeneratedWorkspaceState & {
        error?: string;
      };
      if (!response.ok || !data.bundle) {
        setErrorMessage(data.error ?? "Failed to generate workflow bundle.");
        return;
      }

      setWorkspace({
        blueprint: data.blueprint,
        bundle: data.bundle,
        validation: data.validation,
        isDemoPreview: false,
      });
      setStep("workspace");
    } catch {
      setErrorMessage("Network error while generating your workflow.");
    } finally {
      setIsBusy(false);
    }
  }

  function collectCurrentRoundAnswers(
    useOnlyRecommended: boolean,
  ): ClarificationAnswer[] {
    if (!clarificationRound) return [...priorRoundAnswers];
    const currentAnswers = clarificationRound.questions.map((question) => {
      const recommended =
        question.options.find((opt) => opt.recommended) ?? question.options[0]!;
      if (useOnlyRecommended) {
        return {
          questionId: question.id,
          topic: question.topic,
          question: question.question,
          selectedOptionLabel: recommended.label,
        };
      }

      const sel = selections[question.id];
      const chosenOpt =
        question.options.find((opt) => opt.id === sel?.optionId) ?? recommended;
      return {
        questionId: question.id,
        topic: question.topic,
        question: question.question,
        selectedOptionLabel: chosenOpt.label,
        ...(sel?.customText.trim()
          ? { customAnswer: sel.customText.trim() }
          : {}),
      };
    });

    return [...priorRoundAnswers, ...currentAnswers];
  }

  async function handleQuickTweak(tweakRequest: string) {
    if (!workspace) return;
    setTweakError(null);
    setIsTweaking(true);
    try {
      const response = await fetch("/api/tweak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials: {
            provider,
            apiKey: apiKey.trim(),
            ...(modelOverride.trim() ? { model: modelOverride.trim() } : {}),
          },
          currentBlueprint: workspace.blueprint,
          tweakRequest,
        }),
      });

      const data = (await response.json()) as GeneratedWorkspaceState & {
        error?: string;
      };
      if (!response.ok || !data.bundle) {
        setTweakError(data.error ?? "Could not apply Quick-Tweak.");
        return;
      }

      setWorkspace({
        blueprint: data.blueprint,
        bundle: data.bundle,
        validation: data.validation,
        isDemoPreview: false,
      });
    } catch {
      setTweakError("Network error while applying Quick-Tweak.");
    } finally {
      setIsTweaking(false);
    }
  }

  return (
    <div className="relative min-h-screen bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <TopNav
          currentStep={step}
          hasApiKey={hasApiKey}
          hasWorkspace={Boolean(workspace)}
          registeredName={registeredLead?.fullName ?? null}
          theme={theme}
          onToggleTheme={() =>
            setTheme((prev) => (prev === "dark" ? "light" : "dark"))
          }
          onNavigateStep={(next) => {
            setErrorMessage(null);
            setStep(next);
          }}
          onStartFromNav={handleStartGenerator}
        />

        <main className="flex-1">
          {step === "landing" && (
            <HeroLanding
              onStart={handleStartGenerator}
              onOpenDemoPreview={() => openDemoForPreset("nextjs-supabase")}
            />
          )}

          {step === "register" && (
            <StepRegister
              onRegistered={handleLeadRegistered}
              onBack={() => setStep("landing")}
            />
          )}

          {step === "onboarding" && (
            <StepOnboarding
              builderProfile={builderProfile}
              agentTargets={agentTargets}
              provider={provider}
              apiKey={apiKey}
              modelOverride={modelOverride}
              onChangeProfile={setBuilderProfile}
              onToggleAgentTarget={handleToggleAgentTarget}
              onChangeProvider={setProvider}
              onChangeApiKey={handleChangeApiKey}
              onChangeModelOverride={setModelOverride}
              onContinue={() => setStep("spec")}
            />
          )}

          {step === "spec" && (
            <StepSpecInput
              specText={specText}
              specFileName={specFileName}
              hasApiKey={hasApiKey}
              isBusy={isBusy}
              errorMessage={errorMessage}
              onChangeSpecText={(text, fileName) => {
                setSpecText(text);
                if (fileName !== undefined) setSpecFileName(fileName);
              }}
              onBack={() => setStep("onboarding")}
              onAnalyze={() => void requestClarificationRound(1, [])}
              onDirectGenerate={() => void runGeneration([])}
              onOpenOnboardingForKey={() => setStep("onboarding")}
            />
          )}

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
              onChangeCustomText={(questionId, customText) =>
                setSelections((prev) => ({
                  ...prev,
                  [questionId]: {
                    optionId: prev[questionId]?.optionId ?? "",
                    customText,
                  },
                }))
              }
              onAcceptAllAndGenerate={() =>
                void runGeneration(collectCurrentRoundAnswers(true))
              }
              onRunSecondRound={() =>
                void requestClarificationRound(
                  2,
                  collectCurrentRoundAnswers(false),
                )
              }
              onGenerateWithChoices={() =>
                void runGeneration(collectCurrentRoundAnswers(false))
              }
              onBack={() => setStep("spec")}
            />
          )}

          {step === "workspace" && workspace && (
            <StepWorkspace
              workspace={workspace}
              hasApiKey={hasApiKey}
              isTweaking={isTweaking}
              tweakError={tweakError}
              onQuickTweak={handleQuickTweak}
              onSwitchDemoPreset={openDemoForPreset}
              onStartOver={() => {
                setErrorMessage(null);
                setStep(registeredLead ? "spec" : "register");
              }}
            />
          )}
        </main>

        <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground">
          <div className="mx-auto max-w-6xl px-4 sm:px-8 xl:max-w-7xl">
            GraphFlow — Open-source AI project setup generator. Your AI keys
            stay private in your browser session.
          </div>
        </footer>
      </div>
    </div>
  );
}
