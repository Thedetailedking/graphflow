"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCircle2,
  Sparkles,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

const PROMPT_1_CHUNKS = [
  "/graph ",
  "Add ",
  "Stripe ",
  "checkout ",
  "for ",
  "teams",
] as const;

const PROMPT_2_CHUNKS = ["Looks ", "good, ", "build ", "it"] as const;

// Chronological chat timeline:
// 0: Typing first user prompt in composer
// 1: User bubble 1 appears ("/graph Add Stripe checkout for teams")
// 2: AI streams /architect plan + asks plain-English approval question
// 3: Typing second user reply in composer ("Looks good, build it")
// 4: User bubble 2 appears ("Looks good, build it")
// 5: AI builds Database & UI (green)
// 6: Independent /review catches bug in Billing API
// 7: AI auto-fixes Billing API & passes tests
// 8: AI streams final plain-English "Aha!" summary + rule saved
type ChatPhase = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export function HeroSimulation() {
  const [phase, setPhase] = useState<ChatPhase>(0);
  const [composerText, setComposerText] = useState("");
  const [sendingPress, setSendingPress] = useState(false);
  const [cycle, setCycle] = useState(0);
  const feedRef = useRef<HTMLDivElement | null>(null);

  // Smoothly keep newest streamed message visible inside the chat window only
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [phase]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setPhase(8);
      setComposerText("");
      return;
    }

    const timers: number[] = [];
    setPhase(0);
    setComposerText("");
    setSendingPress(false);

    let t = 220;

    // 1. Human word-burst typing for Prompt 1
    let built1 = "";
    const burstDelays1 = [130, 160, 145, 175, 115, 150];
    PROMPT_1_CHUNKS.forEach((chunk, idx) => {
      t += burstDelays1[idx] ?? 140;
      const snapshot = (built1 += chunk);
      timers.push(window.setTimeout(() => setComposerText(snapshot), t));
    });

    // Press send & append User Bubble 1
    t += 240;
    timers.push(window.setTimeout(() => setSendingPress(true), t));
    t += 150;
    timers.push(
      window.setTimeout(() => {
        setSendingPress(false);
        setComposerText("");
        setPhase(1);
      }, t),
    );

    // 2. AI plans & asks plain-English approval question
    t += 780;
    timers.push(window.setTimeout(() => setPhase(2), t));

    // 3. Human word-burst typing for Approval reply ("Looks good, build it")
    t += 1350;
    timers.push(window.setTimeout(() => setPhase(3), t));
    let built2 = "";
    const burstDelays2 = [150, 165, 130, 140];
    PROMPT_2_CHUNKS.forEach((chunk, idx) => {
      t += burstDelays2[idx] ?? 140;
      const snapshot = (built2 += chunk);
      timers.push(window.setTimeout(() => setComposerText(snapshot), t));
    });

    t += 230;
    timers.push(window.setTimeout(() => setSendingPress(true), t));
    t += 150;
    timers.push(
      window.setTimeout(() => {
        setSendingPress(false);
        setComposerText("");
        setPhase(4);
      }, t),
    );

    // 4. Stream parallel build -> review catch -> auto-fix -> final human summary
    t += 680;
    timers.push(window.setTimeout(() => setPhase(5), t));
    t += 1250;
    timers.push(window.setTimeout(() => setPhase(6), t));
    t += 1550;
    timers.push(window.setTimeout(() => setPhase(7), t));
    t += 950;
    timers.push(window.setTimeout(() => setPhase(8), t));

    // Hold final completed thread so anyone can read it comfortably, then loop
    t += 4800;
    timers.push(window.setTimeout(() => setCycle((prev) => prev + 1), t));

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [cycle]);

  const isTypingInBox = composerText.length > 0;

  return (
    <div
      aria-label="Live preview of an AI coding session powered by GraphFlow"
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-black/20"
    >
      {/* Recognizable AI Coding Chat Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/45 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex items-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
            <span className="h-2.5 w-2.5 rounded-full bg-border" />
          </span>
          <span className="ml-1 truncate text-xs font-medium text-foreground">
            AI Coding Chat
          </span>
          <span className="truncate font-mono text-[11px] text-muted-foreground">
            · my-saas-app
          </span>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
          <Sparkles className="h-2.5 w-2.5 text-primary" />
          GraphFlow active
        </span>
      </div>

      {/* Chronological Chat Thread (never blank, appends downward naturally) */}
      <div className="flex h-[386px] flex-col justify-between bg-background/35 p-3.5 sm:h-[404px] sm:p-4">
        <div
          ref={feedRef}
          className="flex-1 space-y-3 overflow-y-auto pr-0.5"
        >
          {/* Always-visible starter context pill so frame 1 already looks like a real chat */}
          <div className="flex items-center justify-center">
            <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[10px] text-muted-foreground">
              Loaded your project plan, design rules &amp; quality checks
            </span>
          </div>

          {/* Turn 1 — User asks /graph to build a feature */}
          {phase >= 1 && (
            <div className="animate-step-in flex justify-end">
              <div className="max-w-[86%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-xs">
                <span className="font-mono font-semibold">/graph</span> Add
                Stripe checkout for teams
              </div>
            </div>
          )}

          {/* Turn 2 — AI plans first & asks plain-English approval */}
          {phase >= 2 && (
            <div className="animate-step-in space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                <Check className="h-3 w-3 text-primary" />
                <span>Planned 3 safe steps using your project rules</span>
              </div>
              <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                I broke this into <strong>Database</strong>,{" "}
                <strong>Billing API</strong>, and <strong>Checkout UI</strong>{" "}
                so existing pages stay untouched. Ready for me to build?
              </div>
            </div>
          )}

          {/* Turn 3 — User explicitly replies to approve! */}
          {phase >= 4 && (
            <div className="animate-step-in flex justify-end">
              <div className="rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-xs">
                Looks good, build it
              </div>
            </div>
          )}

          {/* Turn 4 — Chronological tool trace lines (append one-by-one, never overwrite!) */}
          {phase >= 5 && (
            <div className="animate-step-in space-y-1.5 pl-0.5 font-mono text-[11px]">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">
                  Built <span className="text-foreground">Database</span> &amp;{" "}
                  <span className="text-foreground">Checkout UI</span>
                </span>
              </div>

              {phase >= 6 && (
                <div className="animate-step-in flex items-center gap-2 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Review caught bug: Billing API missed team check
                  </span>
                </div>
              )}

              {phase >= 7 && (
                <div className="animate-step-in flex items-center gap-2 text-primary">
                  <Wrench className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Auto-fixed Billing API &amp; passed all tests
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Turn 5 — Plain-English "Aha!" AI summary bubble */}
          {phase >= 8 && (
            <div className="animate-step-in max-w-[94%] rounded-2xl rounded-tl-sm border border-primary/30 bg-accent/65 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
              <span className="mb-1 inline-flex items-center gap-1.5 font-semibold text-primary">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Team checkout is ready &amp; verified
              </span>
              <p className="text-foreground/90">
                All checks passed—and I{" "}
                <strong>saved that team-permission rule</strong> in your project
                memory so I never make that mistake again.
              </p>
            </div>
          )}
        </div>

        {/* Realistic ChatGPT / Codex Composer Bar */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-2xs">
          <div className="min-w-0 flex-1 truncate text-xs">
            {isTypingInBox ? (
              <span className="font-medium text-foreground">
                {composerText}
                <span
                  aria-hidden="true"
                  className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 bg-primary"
                />
              </span>
            ) : (
              <span className="text-muted-foreground/65">
                {phase === 2
                  ? "Reply to approve the plan…"
                  : phase >= 8
                    ? "Message your AI coding agent…"
                    : "Agent working…"}
              </span>
            )}
          </div>

          <span
            aria-hidden="true"
            className={cn(
              "inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform duration-150",
              sendingPress
                ? "scale-90 bg-primary text-primary-foreground"
                : isTypingInBox
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground",
            )}
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}
