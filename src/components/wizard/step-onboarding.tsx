"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Sparkles,
} from "lucide-react";
import { AI_PROVIDER_LIST, type AiProviderId } from "@/ai/providers";
import {
  AGENT_TARGET_LIST,
  BUILDER_PROFILE_LIST,
  type AgentTargetId,
  type BuilderProfileId,
} from "@/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StepOnboardingProps {
  builderProfile: BuilderProfileId;
  agentTargets: AgentTargetId[];
  provider: AiProviderId;
  apiKey: string;
  modelOverride: string;
  onChangeProfile: (profile: BuilderProfileId) => void;
  onToggleAgentTarget: (target: AgentTargetId) => void;
  onChangeProvider: (provider: AiProviderId) => void;
  onChangeApiKey: (key: string) => void;
  onChangeModelOverride: (model: string) => void;
  onContinue: () => void;
}

export function StepOnboarding({
  builderProfile,
  agentTargets,
  provider,
  apiKey,
  modelOverride,
  onChangeProfile,
  onToggleAgentTarget,
  onChangeProvider,
  onChangeApiKey,
  onChangeModelOverride,
  onContinue,
}: StepOnboardingProps) {
  const [showKey, setShowKey] = useState(false);
  const [showGeminiGuide, setShowGeminiGuide] = useState(
    builderProfile === "first-time",
  );

  const selectedProvider =
    AI_PROVIDER_LIST.find((p) => p.id === provider) ?? AI_PROVIDER_LIST[0]!;
  const canContinue = agentTargets.length > 0;

  return (
    <div className="animate-step-in mx-auto max-w-4xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-8 sm:py-10">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">
          01 · Setup &amp; Preferences
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Tailor the workflow to how you build
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          These choices shape both how this app explains decisions and how your
          generated coding agent talks to you inside your project.
        </p>
      </div>

      {/* Section A: Builder Profile */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            1. Your Experience Level
          </h2>
          <Badge variant="outline">Adapts AGENTS.md tone</Badge>
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          {BUILDER_PROFILE_LIST.map((profile) => {
            const selected = builderProfile === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onChangeProfile(profile.id)}
                className={cn(
                  "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-5 text-left",
                  selected && "interactive-card-selected",
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {profile.shortLabel}
                    </span>
                    <span
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-transparent",
                      )}
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {profile.description}
                  </p>
                </div>
                <p className="mt-4 border-t border-border pt-3 text-[11px] text-accent-foreground">
                  {profile.tagline}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section B: Target Coding Environments */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            2. Coding Environment(s)
          </h2>
          <span className="text-xs text-muted-foreground">
            Select one or more
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {AGENT_TARGET_LIST.map((agent) => {
            const selected = agentTargets.includes(agent.id);
            return (
              <button
                key={agent.id}
                type="button"
                onClick={() => onToggleAgentTarget(agent.id)}
                className={cn(
                  "interactive-card flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 text-left",
                  selected && "interactive-card-selected",
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {agent.name}
                    </span>
                    <Badge variant="mono">{agent.primarySkillsDir}</Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {agent.tagline}
                  </p>
                </div>
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-transparent",
                  )}
                >
                  {selected && <Check className="h-3 w-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section C: BYOK API Key (Session Only) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            3. Bring Your Own AI Key (Browser Session Only)
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-accent-foreground">
            <Lock className="h-3.5 w-3.5" />
            Never stored in a database or logged
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {AI_PROVIDER_LIST.map((item) => {
            const selected = provider === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeProvider(item.id)}
                className={cn(
                  "interactive-card flex cursor-pointer flex-col gap-1.5 rounded-xl border border-border bg-card p-4 text-left",
                  selected && "interactive-card-selected",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {item.name}
                  </span>
                  {item.featuredForBeginners && (
                    <Badge variant="default" className="text-[10px]">
                      Free Tier
                    </Badge>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.summary}
                </p>
              </button>
            );
          })}
        </div>

        <Card className="bg-card">
          <CardContent className="space-y-4 p-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
              <div className="space-y-1.5">
                <label
                  htmlFor="byok-api-key"
                  className="flex items-center gap-1.5 text-xs font-medium text-foreground"
                >
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  {selectedProvider.name} API Key
                </label>
                <div className="relative">
                  <input
                    id="byok-api-key"
                    type={showKey ? "text" : "password"}
                    value={apiKey}
                    onChange={(e) => onChangeApiKey(e.target.value)}
                    placeholder={`Paste your ${selectedProvider.name} key (${selectedProvider.keyPrefixHint})`}
                    autoComplete="off"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 pr-10 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? "Hide API key" : "Show API key"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="model-override"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Model (optional)
                </label>
                <input
                  id="model-override"
                  type="text"
                  value={modelOverride}
                  onChange={(e) => onChangeModelOverride(e.target.value)}
                  placeholder={selectedProvider.defaultModel}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-xs"
                />
              </div>
            </div>

            {/* 60-second Free Gemini API Key visual guide */}
            {provider === "google" && (
              <div className="rounded-lg border border-primary/25 bg-accent/60 p-4">
                <button
                  type="button"
                  onClick={() => setShowGeminiGuide((prev) => !prev)}
                  className="flex w-full cursor-pointer items-center justify-between text-left"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent-foreground">
                    <Sparkles className="h-3.5 w-3.5" />
                    Need a free API key? 60-second Google AI Studio guide (no
                    credit card)
                  </span>
                  {showGeminiGuide ? (
                    <ChevronUp className="h-4 w-4 text-accent-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-accent-foreground" />
                  )}
                </button>

                {showGeminiGuide && (
                  <ol className="mt-3 grid gap-2.5 border-t border-primary/15 pt-3 text-xs text-muted-foreground sm:grid-cols-3">
                    <li className="rounded-md border border-border bg-background/80 p-3">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        STEP 1
                      </span>
                      <p className="mt-1 text-foreground">
                        Open Google AI Studio and sign in with your Google
                        account.
                      </p>
                      <a
                        href={selectedProvider.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                      >
                        Open AI Studio
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </li>
                    <li className="rounded-md border border-border bg-background/80 p-3">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        STEP 2
                      </span>
                      <p className="mt-1 text-foreground">
                        Click <strong>Create API Key</strong> and copy the key
                        starting with <code className="font-mono">AIza</code>.
                      </p>
                    </li>
                    <li className="rounded-md border border-border bg-background/80 p-3">
                      <span className="font-mono text-[11px] font-semibold text-primary">
                        STEP 3
                      </span>
                      <p className="mt-1 text-foreground">
                        Paste it above. It stays strictly in your browser tab
                        session and clears when you close the tab.
                      </p>
                    </li>
                  </ol>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          You can add or swap your API key anytime before running AI analysis.
        </p>
        <Button
          type="button"
          size="lg"
          disabled={!canContinue}
          onClick={onContinue}
          className="h-11 w-full sm:w-auto"
        >
          Continue to Your Idea
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
