"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquarePlus,
  Plus,
  Sparkles,
  Zap,
} from "lucide-react";
import type { ClarificationRound } from "@/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CUSTOM_OPTION_ID, type ClarificationSelections } from "./types";

interface StepClarifyProps {
  round: ClarificationRound;
  selections: ClarificationSelections;
  globalOverrideNote?: string;
  isBusy: boolean;
  errorMessage: string | null;
  onSelectOption: (questionId: string, optionId: string) => void;
  onChangeCustomText: (questionId: string, text: string) => void;
  onChangeGlobalOverrideNote?: (text: string) => void;
  onAcceptAllAndGenerate: () => void;
  onRunSecondRound: () => void;
  onGenerateWithChoices: () => void;
  onBack: () => void;
}

export function StepClarify({
  round,
  selections,
  globalOverrideNote = "",
  isBusy,
  errorMessage,
  onSelectOption,
  onChangeCustomText,
  onChangeGlobalOverrideNote,
  onAcceptAllAndGenerate,
  onRunSecondRound,
  onGenerateWithChoices,
  onBack,
}: StepClarifyProps) {
  const total = round.questions.length;
  const canRunRoundTwo = round.roundNumber === 1 && total > 0;

  const [activeIndex, setActiveIndex] = useState(0);
  const [visitedIndices, setVisitedIndices] = useState<number[]>([0]);
  const [showDetected, setShowDetected] = useState(false);
  const [showGlobalOverride, setShowGlobalOverride] = useState(false);
  const [customValidationErrorId, setCustomValidationErrorId] = useState<
    string | null
  >(null);

  // Reset focus state whenever a new clarification round arrives (e.g. Round 1 -> Round 2)
  useEffect(() => {
    setActiveIndex(0);
    setVisitedIndices([0]);
    setShowDetected(false);
    setCustomValidationErrorId(null);
  }, [round]);

  const safeIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;
  const currentQuestion = total > 0 ? round.questions[safeIndex]! : null;
  const isLastQuestion = total === 0 || safeIndex === total - 1;
  const progressPercent = total > 0 ? ((safeIndex + 1) / total) * 100 : 100;

  function isCustomIncomplete(questionId: string): boolean {
    const sel = selections[questionId];
    return (
      sel?.optionId === CUSTOM_OPTION_ID &&
      (sel.customText?.trim().length ?? 0) === 0
    );
  }

  function findFirstIncompleteCustomIndex(): number {
    return round.questions.findIndex((q) => isCustomIncomplete(q.id));
  }

  function goToQuestion(nextIdx: number) {
    if (nextIdx < 0 || nextIdx >= total) return;
    // Block advancing forward if the current question has "Other / My own choice" selected but empty
    if (
      nextIdx > safeIndex &&
      currentQuestion &&
      isCustomIncomplete(currentQuestion.id)
    ) {
      setCustomValidationErrorId(currentQuestion.id);
      return;
    }
    setCustomValidationErrorId(null);
    setActiveIndex(nextIdx);
    setVisitedIndices((prev) =>
      prev.includes(nextIdx) ? prev : [...prev, nextIdx],
    );
  }

  function handleValidatedAction(action: () => void) {
    const incompleteIdx = findFirstIncompleteCustomIndex();
    if (incompleteIdx !== -1) {
      const targetQ = round.questions[incompleteIdx]!;
      setActiveIndex(incompleteIdx);
      setCustomValidationErrorId(targetQ.id);
      return;
    }
    setCustomValidationErrorId(null);
    action();
  }

  return (
    <div className="animate-step-in mx-auto max-w-3xl space-y-5 sm:space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            03 · Quick Choices · Round {round.roundNumber} of 2
          </p>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {round.roundNumber === 1
              ? "Lock in your key choices"
              : "Tailored follow-ups for your stack"}
          </h1>
          <p className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {round.summary}
          </p>
        </div>

        {total > 1 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isBusy}
            onClick={onAcceptAllAndGenerate}
            className="h-9 w-full shrink-0 text-xs sm:w-auto"
          >
            <Zap className="h-3.5 w-3.5 text-primary" />
            Use all recommended
          </Button>
        )}
      </div>

      {/* Collapsible Detected Decisions — keeps mobile screen focused on the question */}
      {round.detectedDecisions.length > 0 && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDetected((prev) => !prev)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
            <span>
              Already detected from your idea ({round.detectedDecisions.length})
            </span>
            {showDetected ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>

          {showDetected && (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card/70 p-2.5">
              {round.detectedDecisions.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-primary" />
                  <span>{item}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {currentQuestion === null ? (
        <Card className="bg-card">
          <CardContent className="flex flex-col items-center gap-3 p-6 text-center sm:p-8">
            <CheckCircle2 className="h-8 w-8 text-primary" />
            <h2 className="text-lg font-semibold">
              Everything is locked in—ready to generate
            </h2>
            <p className="max-w-md text-sm text-muted-foreground">
              No extra questions needed. Tap Generate below to build your custom
              workspace.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {/* Progress Bar + Clickable Question Pills */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono font-semibold text-foreground">
                Question {safeIndex + 1} of {total}
              </span>
              <span className="truncate pl-2">{currentQuestion.topic}</span>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {total > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {round.questions.map((q, idx) => {
                  const isActive = idx === safeIndex;
                  const isExplicitlyPicked = Boolean(selections[q.id]?.optionId);
                  const isVisited = visitedIndices.includes(idx) || isExplicitlyPicked;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => goToQuestion(idx)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                        isActive
                          ? "border-primary bg-accent text-accent-foreground"
                          : isVisited
                            ? "border-border bg-card text-foreground hover:border-primary/40"
                            : "border-border/70 bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <span className="font-mono text-[10px]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="max-w-[110px] truncate">{q.topic}</span>
                      {isExplicitlyPicked && !isActive && (
                        <Check className="h-3 w-3 shrink-0 text-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Single Focused Question Card */}
          {(() => {
            const currentSelection = selections[currentQuestion.id];
            const recommendedOpt =
              currentQuestion.options.find((o) => o.recommended) ??
              currentQuestion.options[0]!;
            const activeOptionId =
              currentSelection?.optionId ?? recommendedOpt.id;
            const customText = currentSelection?.customText ?? "";
            const isCustomSelected = activeOptionId === CUSTOM_OPTION_ID;

            return (
              <Card key={currentQuestion.id} className="bg-card">
                <CardContent className="space-y-4 p-4 sm:p-6">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold leading-snug text-foreground sm:text-lg">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {currentQuestion.whyItMatters}
                    </p>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {currentQuestion.options.map((option) => {
                      const isSelected = activeOptionId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          onClick={() => {
                            setCustomValidationErrorId(null);
                            onSelectOption(currentQuestion.id, option.id);
                          }}
                          className={cn(
                            "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-background/70 p-3.5 text-left",
                            isSelected && "interactive-card-selected",
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-semibold text-foreground sm:text-sm">
                                  {option.label}
                                </span>
                                {option.recommended && (
                                  <Badge
                                    variant="default"
                                    className="px-1.5 py-0 text-[9px]"
                                  >
                                    Recommended
                                  </Badge>
                                )}
                              </div>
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
                        </button>
                      );
                    })}

                    {currentQuestion.allowCustomInput && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() =>
                          onSelectOption(currentQuestion.id, CUSTOM_OPTION_ID)
                        }
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelectOption(
                              currentQuestion.id,
                              CUSTOM_OPTION_ID,
                            );
                          }
                        }}
                        className={cn(
                          "interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-dashed border-border bg-background/70 p-3.5 text-left sm:col-span-2",
                          isCustomSelected &&
                            "interactive-card-selected border-solid",
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <span className="text-xs font-semibold text-foreground sm:text-sm">
                                Other / My own choice
                              </span>
                              <p className="text-xs leading-relaxed text-muted-foreground">
                                Pick a different tool or explain your own
                                approach in a sentence or two.
                              </p>
                            </div>
                            <span
                              className={cn(
                                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                                isCustomSelected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border",
                              )}
                            >
                              {isCustomSelected && (
                                <Check className="h-2.5 w-2.5" />
                              )}
                            </span>
                          </div>

                          {isCustomSelected && (
                            <div className="space-y-1.5">
                              <textarea
                                rows={2}
                                autoFocus
                                value={customText}
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  if (e.target.value.trim().length > 0) {
                                    setCustomValidationErrorId(null);
                                  }
                                  onChangeCustomText(
                                    currentQuestion.id,
                                    e.target.value,
                                  );
                                }}
                                placeholder="Explain your choice (e.g. 'Use Convex' or 'Skip n8n subscription and build those automations directly in our backend functions')…"
                                className={cn(
                                  "min-h-[68px] w-full resize-y rounded-lg border bg-background px-3 py-2 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs",
                                  customValidationErrorId === currentQuestion.id
                                    ? "border-destructive ring-1 ring-destructive/40"
                                    : "border-input",
                                )}
                              />
                              {customValidationErrorId ===
                              currentQuestion.id ? (
                                <p className="text-[11px] font-medium text-destructive">
                                  Please describe your choice above, or pick one
                                  of the options.
                                </p>
                              ) : customText.trim().length === 0 ? (
                                <p className="text-[11px] text-muted-foreground">
                                  Write a tool name or short explanation to
                                  continue.
                                </p>
                              ) : null}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })()}
        </div>
      )}

      {isLastQuestion && onChangeGlobalOverrideNote && (
        <div className="space-y-2">
          {showGlobalOverride || globalOverrideNote.length > 0 ? (
            <div className="space-y-1.5 rounded-xl border border-border bg-card p-3.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="global-override-note"
                  className="text-xs font-semibold text-foreground"
                >
                  Final override or extra instruction (overrides spec defaults)
                </label>
                {globalOverrideNote.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setShowGlobalOverride(false)}
                    className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Hide
                  </button>
                )}
              </div>
              <textarea
                id="global-override-note"
                rows={2}
                value={globalOverrideNote}
                onChange={(e) => onChangeGlobalOverrideNote(e.target.value)}
                placeholder="Optional: override anything auto-detected from your spec (e.g. 'Swap Convex for InsForge' or 'Build automations in our backend instead of n8n')…"
                className="min-h-[60px] w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-xs"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowGlobalOverride(true)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Plus className="h-3.5 w-3.5 text-primary" />
              <span>
                Want to override anything auto-detected from your idea? Add a
                note
              </span>
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      {/* Clean Step Footer Navigation */}
      <div className="flex flex-col-reverse gap-2.5 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        {safeIndex > 0 ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => goToQuestion(safeIndex - 1)}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Previous
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4" />
            Edit Idea
          </Button>
        )}

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {!isLastQuestion ? (
            <Button
              type="button"
              size="lg"
              disabled={isBusy}
              onClick={() => goToQuestion(safeIndex + 1)}
              className="h-11 w-full sm:w-auto"
            >
              Next Question
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <>
              {canRunRoundTwo && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => handleValidatedAction(onRunSecondRound)}
                  className="h-11 w-full border border-primary/40 bg-accent text-accent-foreground hover:bg-accent/80 sm:h-10 sm:w-auto"
                >
                  <MessageSquarePlus className="h-4 w-4 text-primary" />
                  Tailor Follow-Ups (Round 2)
                </Button>
              )}

              <Button
                type="button"
                size="lg"
                disabled={isBusy}
                onClick={() => handleValidatedAction(onGenerateWithChoices)}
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
            </>
          )}
        </div>
      </div>
    </div>
  );
}
