"use client";

import { KeyRound, Moon, Sparkles, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WIZARD_STEPS, type WizardStep } from "./types";

interface TopNavProps {
  currentStep: WizardStep;
  hasApiKey: boolean;
  hasWorkspace: boolean;
  registeredName: string | null;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onNavigateStep: (step: WizardStep) => void;
  onStartFromNav: () => void;
}

const STEP_ORDER: Record<WizardStep, number> = {
  landing: 0,
  register: 0,
  onboarding: 1,
  spec: 2,
  clarify: 3,
  workspace: 4,
};

export function TopNav({
  currentStep,
  hasApiKey,
  hasWorkspace,
  registeredName,
  theme,
  onToggleTheme,
  onNavigateStep,
  onStartFromNav,
}: TopNavProps) {
  const activeIdx = STEP_ORDER[currentStep];
  const showWizardNav =
    currentStep !== "landing" && currentStep !== "register";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
        <button
          type="button"
          onClick={() => onNavigateStep("landing")}
          className="group flex min-w-0 cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground transition-transform duration-200 group-hover:scale-105">
            <Sparkles className="h-4 w-4" />
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold tracking-tight text-foreground">
              GraphFlow
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:block">
              AI Project Setup
            </span>
          </div>
        </button>

        {showWizardNav && (
          <nav
            aria-label="Workflow steps"
            className="hidden items-center gap-1 md:flex"
          >
            {WIZARD_STEPS.map((step) => {
              const stepIdx = STEP_ORDER[step.id];
              const isActive = currentStep === step.id;
              const isCompleted = activeIdx > stepIdx;
              const isReachable =
                stepIdx <= activeIdx || (step.id === "workspace" && hasWorkspace);

              return (
                <button
                  key={step.id}
                  type="button"
                  disabled={!isReachable}
                  onClick={() => isReachable && onNavigateStep(step.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : isCompleted
                        ? "cursor-pointer text-foreground hover:bg-secondary/70"
                        : isReachable
                          ? "cursor-pointer text-muted-foreground hover:text-foreground"
                          : "cursor-not-allowed text-muted-foreground/45",
                  )}
                >
                  <span className="font-mono text-[11px] opacity-75">
                    {step.number}
                  </span>
                  <span>{step.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {showWizardNav && (
            <div
              className={cn(
                "hidden items-center gap-2 rounded-full border px-3 py-1 text-xs lg:flex",
                hasApiKey
                  ? "border-primary/30 bg-accent text-accent-foreground"
                  : "border-border bg-secondary/50 text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  hasApiKey
                    ? "bg-primary animate-soft-pulse"
                    : "bg-muted-foreground/50",
                )}
              />
              <KeyRound className="h-3 w-3" />
              <span>{hasApiKey ? "AI Key Ready" : "No Key Yet"}</span>
            </div>
          )}

          {registeredName && currentStep === "landing" && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Hi, {registeredName.split(" ")[0]}
            </span>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggleTheme}
            className="h-9 w-9 shrink-0"
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>

          {currentStep === "landing" && (
            <Button
              type="button"
              size="sm"
              onClick={onStartFromNav}
              className="h-9 px-3.5 text-xs sm:px-4"
            >
              Start Free
            </Button>
          )}
        </div>
      </div>

      {/* Mobile Wizard Step Bar */}
      {showWizardNav && (
        <nav
          aria-label="Mobile workflow steps"
          className="flex items-center justify-between gap-1 overflow-x-auto border-t border-border bg-card/60 px-3 py-2 md:hidden"
        >
          {WIZARD_STEPS.map((step) => {
            const stepIdx = STEP_ORDER[step.id];
            const isActive = currentStep === step.id;
            const isCompleted = activeIdx > stepIdx;
            const isReachable =
              stepIdx <= activeIdx || (step.id === "workspace" && hasWorkspace);

            return (
              <button
                key={step.id}
                type="button"
                disabled={!isReachable}
                onClick={() => isReachable && onNavigateStep(step.id)}
                className={cn(
                  "flex min-h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : isCompleted
                      ? "text-foreground"
                      : "text-muted-foreground/55",
                )}
              >
                <span className="font-mono text-[10px] opacity-80">
                  {step.number}
                </span>
                <span>{step.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
