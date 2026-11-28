"use client";

import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Info,
  Loader2,
  MessageSquarePlus,
  Sparkles,
  Zap,
} from "lucide-react";
import type { ClarificationRound } from "@/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ClarificationSelections } from "./types";

interface StepClarifyProps {
  round: ClarificationRound;
  selections: ClarificationSelections;
  isBusy: boolean;
  errorMessage: string | null;
  onSelectOption: (questionId: string, optionId: string) => void;
  onChangeCustomText: (questionId: string, text: string) => void;
  onAcceptAllAndGenerate: () => void;
  onRunSecondRound: () => void;
  onGenerateWithChoices: () => void;
  onBack: () => void;
}

export function StepClarify({
  round,
  selections,
  isBusy,
  errorMessage,
  onSelectOption,
  onChangeCustomText,
  onAcceptAllAndGenerate,
  onRunSecondRound,
  onGenerateWithChoices,
  onBack,
}: StepClarifyProps) {
  const canRunRoundTwo = round.roundNumber === 1 && round.questions.length > 0;

  return (
    <div className="animate-step-in mx-auto max-w-4xl space-y-7 px-4 py-8 sm:space-y-8 sm:px-8 sm:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            03 · Quick Decisions (Round {round.roundNumber} of 2)
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Lock in the missing details
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
            {round.summary}
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          disabled={isBusy}
          onClick={onAcceptAllAndGenerate}
          className="h-11 w-full sm:h-10 sm:w-auto"
        >
          <Zap className="h-4 w-4 text-primary" />
          Accept all recommendations &amp; generate
        </Button>
      </div>

      {round.detectedDecisions.length > 0 && (
        <div className="rounded-xl border border-border bg-card/70 p-4">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Already decided from your spec
          </p>
          <div className="flex flex-wrap gap-2">
            {round.detectedDecisions.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 rounded-md border border-primary/20 bg-accent/60 px-2.5 py-1 text-xs text-accent-foreground"
              >
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      {round.questions.length === 0 ? (
        <Card className="bg-card">
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <CheckCircle2 className="h-8 w-8 text-primary" />
            <h2 className="text-lg font-semibold">
              Every important architectural decision is settled!
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              No further clarification questions are needed. Generate your
              complete Graph Engineering workflow below.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {round.questions.map((question, idx) => {
            const currentSelection = selections[question.id];
            const recommendedOpt =
              question.options.find((o) => o.recommended) ??
              question.options[0]!;
            const activeOptionId =
              currentSelection?.optionId ?? recommendedOpt.id;
            const customText = currentSelection?.customText ?? "";

            return (
              <Card key={question.id} className="bg-card">
                <CardContent className="space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-primary/25 bg-accent font-mono text-xs font-semibold text-accent-foreground">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Badge variant="mono">{question.topic}</Badge>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-base font-semibold text-foreground sm:text-lg">
                      {question.question}
                    </h2>
                    <p className="inline-flex items-start gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                      <span>
                        <strong className="text-foreground">
                          Why this matters:
                        </strong>{" "}
                        {question.whyItMatters}
                      </span>
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {question.options.map((option) => {
                      const isSelected = activeOptionId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onSelectOption(question.id, option.id)}
                          className={cn(
                            "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-background/70 p-4 text-left",
                            isSelected && "interactive-card-selected",
                          )}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-foreground">
                                {option.label}
                              </span>
                              <span
                                className={cn(
                                  "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border",
                                )}
                              >
                                {isSelected && <Check className="h-3 w-3" />}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {option.description}
                            </p>
                          </div>
                          {option.recommended && (
                            <div className="mt-3">
                              <Badge variant="default" className="text-[10px]">
                                Recommended
                              </Badge>
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {question.allowCustomInput && (
                    <div className="pt-1">
                      <input
                        type="text"
                        value={customText}
                        onChange={(e) =>
                          onChangeCustomText(question.id, e.target.value)
                        }
                        placeholder="Or type your own preference (optional)…"
                        className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-9 sm:text-xs"
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="h-11 w-full sm:h-10 sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          Edit Idea
        </Button>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {canRunRoundTwo && (
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={onRunSecondRound}
              className="h-11 w-full sm:h-10 sm:w-auto"
            >
              <MessageSquarePlus className="h-4 w-4" />
              Check Follow-Ups (Round 2/2)
            </Button>
          )}

          <Button
            type="button"
            size="lg"
            disabled={isBusy}
            onClick={onGenerateWithChoices}
            className="h-11 w-full sm:w-auto"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Working…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate My Workflow
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
