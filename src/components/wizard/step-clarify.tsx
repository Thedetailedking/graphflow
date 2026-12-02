"use client";

import {
  ArrowLeft,
  Check,
  CheckCircle2,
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
    <div className="animate-step-in mx-auto max-w-4xl space-y-7 sm:space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            03 · Quick Choices (Round {round.roundNumber} of 2)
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
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-muted-foreground">
            Detected:
          </span>
          {round.detectedDecisions.slice(0, 4).map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              <CheckCircle2 className="h-3 w-3 shrink-0 text-primary" />
              <span className="max-w-[240px] truncate">{item}</span>
            </span>
          ))}
        </div>
      )}

      {round.questions.length === 0 ? (
        <Card className="bg-card">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center sm:p-8">
            <CheckCircle2 className="h-8 w-8 text-primary" />
            <h2 className="text-lg font-semibold">
              Everything is clear—ready to generate
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              No extra questions needed. Tap Generate below to create your
              project setup.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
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
                <CardContent className="space-y-3.5 p-4 sm:p-5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono font-semibold text-primary">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>·</span>
                      <span>{question.topic}</span>
                    </div>
                    <h2 className="text-sm font-semibold text-foreground sm:text-base">
                      {question.question}
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {question.whyItMatters}
                    </p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {question.options.map((option) => {
                      const isSelected = activeOptionId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => onSelectOption(question.id, option.id)}
                          className={cn(
                            "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5 text-left",
                            isSelected && "interactive-card-selected",
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-xs font-semibold text-foreground sm:text-sm">
                                {option.label}
                              </span>
                              <span
                                className={cn(
                                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border",
                                )}
                              >
                                {isSelected && <Check className="h-2.5 w-2.5" />}
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {option.description}
                            </p>
                          </div>
                          {option.recommended && (
                            <div className="mt-2">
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
