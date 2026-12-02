"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SimBeat {
  id: string;
  step: string;
  label: string;
  command: string;
  statusLabel: string;
  statusTone: "neutral" | "amber" | "emerald";
  headline: string;
  summary: string;
  tasks: readonly {
    id: string;
    name: string;
    file: string;
    state: "planned" | "running" | "verified" | "failed" | "repaired";
    note: string;
  }[];
  footerNote: string;
}

const SIM_BEATS: readonly SimBeat[] = [
  {
    id: "plan",
    step: "01",
    label: "Plan",
    command: "/graph Build Checkout & Team Billing",
    statusLabel: "Waiting for your OK",
    statusTone: "neutral",
    headline: "/architect drafts the plan before any code is touched",
    summary:
      "Splits the feature into isolated tasks with file boundaries and pauses once for your approval.",
    tasks: [
      {
        id: "T1",
        name: "Database schema & migrations",
        file: "db/migrations/checkout.sql",
        state: "planned",
        note: "Ready after approval",
      },
      {
        id: "T2",
        name: "Server checkout & tenant check",
        file: "src/api/checkout/route.ts",
        state: "planned",
        note: "Depends on T1",
      },
      {
        id: "T3",
        name: "Checkout screen & states",
        file: "src/components/checkout.tsx",
        state: "planned",
        note: "Depends on T2",
      },
    ],
    footerNote: "Blueprint approved by you → /graph starts building automatically",
  },
  {
    id: "build",
    step: "02",
    label: "Build",
    command: "/graph Executing approved blueprint",
    statusLabel: "Syncing code map",
    statusTone: "neutral",
    headline: "Bounded workers build cleanly without colliding",
    summary:
      "Each task edits only its assigned files, updates the local AST code map, and runs real CLI checks.",
    tasks: [
      {
        id: "T1",
        name: "Database schema & migrations",
        file: "db/migrations/checkout.sql",
        state: "verified",
        note: "Migration verified",
      },
      {
        id: "T2",
        name: "Server checkout & tenant check",
        file: "src/api/checkout/route.ts",
        state: "running",
        note: "Running typecheck & tests",
      },
      {
        id: "T3",
        name: "Checkout screen & states",
        file: "src/components/checkout.tsx",
        state: "running",
        note: "Custom controls + states",
      },
    ],
    footerNote: "graphify update . (local AST sync — 0 extra API tokens)",
  },
  {
    id: "catch",
    step: "03",
    label: "Catch",
    command: "/review Independent verification",
    statusLabel: "1 issue caught",
    statusTone: "amber",
    headline: "Fresh-context /review catches a real security bug",
    summary:
      "Instead of trusting the builder, /review inspects the diff, runs tests, and flags only the failed unit.",
    tasks: [
      {
        id: "T1",
        name: "Database schema & migrations",
        file: "db/migrations/checkout.sql",
        state: "verified",
        note: "PASS · Untouched",
      },
      {
        id: "T2",
        name: "Server checkout & tenant check",
        file: "src/api/checkout/route.ts",
        state: "failed",
        note: "Missing org_id scope check",
      },
      {
        id: "T3",
        name: "Checkout screen & states",
        file: "src/components/checkout.tsx",
        state: "verified",
        note: "PASS · Untouched",
      },
    ],
    footerNote: "Repair packet sent for T2 only (T1 & T3 stay safe)",
  },
  {
    id: "heal",
    step: "04",
    label: "Self-Heal",
    command: "/graph Repair T2 → Lock permanent rule",
    statusLabel: "All verified",
    statusTone: "emerald",
    headline: "Fixes T2, proves it passes, and locks the lesson in",
    summary:
      "Adds the server check + regression test, passes /review, and saves the rule so the bug never returns.",
    tasks: [
      {
        id: "T1",
        name: "Database schema & migrations",
        file: "db/migrations/checkout.sql",
        state: "verified",
        note: "PASS",
      },
      {
        id: "T2",
        name: "Server checkout & tenant check",
        file: "src/api/checkout/route.ts",
        state: "repaired",
        note: "Fixed + seam test added",
      },
      {
        id: "T3",
        name: "Checkout screen & states",
        file: "src/components/checkout.tsx",
        state: "verified",
        note: "PASS",
      },
    ],
    footerNote: "Locked permanently in context/lessons.md + auth test suite",
  },
];

const BEAT_DURATION_MS = 3800;

export function HeroSimulation() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SIM_BEATS.length);
    }, BEAT_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [paused]);

  const beat = SIM_BEATS[activeIndex] ?? SIM_BEATS[0]!;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-black/20">
      {/* Window chrome */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground sm:text-xs">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate text-foreground">my-app-setup</span>
          <span className="hidden text-muted-foreground/60 sm:inline">·</span>
          <span className="hidden items-center gap-1 text-[11px] text-muted-foreground sm:inline-flex">
            <GitBranch className="h-3 w-3" />
            main
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium transition-colors duration-200",
              beat.statusTone === "emerald"
                ? "border-primary/35 bg-accent text-accent-foreground"
                : beat.statusTone === "amber"
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "border-border bg-background text-muted-foreground",
            )}
          >
            {beat.statusTone === "emerald" ? (
              <CheckCircle2 className="h-3 w-3 text-primary" />
            ) : beat.statusTone === "amber" ? (
              <AlertTriangle className="h-3 w-3" />
            ) : (
              <ShieldCheck className="h-3 w-3 text-primary" />
            )}
            {beat.statusLabel}
          </span>

          <button
            type="button"
            onClick={() => setPaused((prev) => !prev)}
            aria-label={paused ? "Resume simulation" : "Pause simulation"}
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:text-foreground active:scale-95"
          >
            {paused ? (
              <Play className="h-3 w-3" />
            ) : (
              <Pause className="h-3 w-3" />
            )}
          </button>
        </div>
      </div>

      {/* Interactive 4-beat step selector */}
      <div
        role="tablist"
        aria-label="GraphFlow workflow simulation steps"
        className="grid grid-cols-4 gap-1 border-b border-border bg-background/60 p-1.5"
      >
        {SIM_BEATS.map((item, idx) => {
          const isCurrent = idx === activeIndex;
          const isPast = idx < activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              onClick={() => {
                setActiveIndex(idx);
                setPaused(true);
              }}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-medium transition-[background-color,color,border-color] duration-200 active:scale-[0.98]",
                isCurrent
                  ? "bg-card text-foreground shadow-xs ring-1 ring-primary/35"
                  : isPast
                    ? "text-foreground/80 hover:bg-secondary/60"
                    : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "font-mono text-[10px] tabular-nums",
                  isCurrent ? "font-semibold text-primary" : "opacity-65",
                )}
              >
                {item.step}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Simulation body */}
      <div key={beat.id} className="animate-step-in space-y-3.5 p-4 sm:p-5">
        {/* Prompt command bar */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 font-mono text-[11px] sm:text-xs">
          <span className="select-none text-primary">$</span>
          <span className="truncate text-foreground">{beat.command}</span>
        </div>

        {/* Beat explanation */}
        <div className="space-y-1">
          <p className="text-sm font-semibold tracking-tight text-foreground">
            {beat.headline}
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {beat.summary}
          </p>
        </div>

        {/* Live task graph rows */}
        <div className="space-y-1.5">
          {beat.tasks.map((task) => (
            <div
              key={task.id}
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors duration-200",
                task.state === "failed"
                  ? "border-amber-500/40 bg-amber-500/5"
                  : task.state === "repaired"
                    ? "border-primary/40 bg-accent/60"
                    : "border-border bg-background/70",
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[10px] font-semibold",
                    task.state === "failed"
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                      : task.state === "verified" || task.state === "repaired"
                        ? "bg-primary/15 text-primary"
                        : "bg-secondary text-muted-foreground",
                  )}
                >
                  {task.state === "verified" ? (
                    <Check className="h-3 w-3" />
                  ) : task.state === "repaired" ? (
                    <Wrench className="h-3 w-3" />
                  ) : task.state === "failed" ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    task.id
                  )}
                </span>

                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    {task.name}
                  </p>
                  <p className="flex items-center gap-1 truncate font-mono text-[10px] text-muted-foreground">
                    <FileCode2 className="h-2.5 w-2.5 shrink-0 opacity-70" />
                    <span className="truncate">{task.file}</span>
                  </p>
                </div>
              </div>

              <span
                className={cn(
                  "shrink-0 font-mono text-[10px] font-medium",
                  task.state === "failed"
                    ? "text-amber-600 dark:text-amber-400"
                    : task.state === "repaired" || task.state === "verified"
                      ? "text-primary"
                      : "text-muted-foreground",
                )}
              >
                {task.note}
              </span>
            </div>
          ))}
        </div>

        {/* Compounding outcome footer */}
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground/90">
            <Lock className="h-3 w-3 shrink-0 text-primary" />
            <span className="truncate">{beat.footerNote}</span>
          </span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
            {activeIndex + 1}/{SIM_BEATS.length}
          </span>
        </div>
      </div>
    </div>
  );
}
