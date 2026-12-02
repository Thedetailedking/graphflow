"use client";

import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  FolderTree,
  Layers,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface HeroLandingProps {
  onStart?: () => void;
  onOpenDemoPreview?: () => void;
  primaryHref?: string;
  demoHref?: string;
}

const HOW_IT_WORKS = [
  {
    number: "01",
    title: "Share what you want to build",
    description:
      "Write a short paragraph or upload a Word, PDF, or text document. Pick whether you want simple everyday explanations or technical detail.",
    monoTag: "Step 1 · Your Idea",
  },
  {
    number: "02",
    title: "Pick from simple choice cards",
    description:
      "Answer a few quick multiple-choice cards to pick your tools—or tap one button to accept our beginner-friendly recommendations.",
    monoTag: "Step 2 · Quick Choices",
  },
  {
    number: "03",
    title: "Unzip, paste one prompt, and build",
    description:
      "Open the downloaded folder in your AI coding tool and paste one starter message. Your AI sets everything up and starts building with you.",
    monoTag: "Step 3 · Ready to Build",
  },
];

const INCLUDED_SKILLS = [
  "/graph (runs everything)",
  "/architect (plans first)",
  "/verify (CLI-fast proof)",
  "/diagnose (bugs & speed)",
  "/review (checks code)",
  "/remember (locks in rules)",
  "/design-system (UI craft)",
  "/ui-refine (polishes screens)",
  "/imprint (reuses UI)",
];

export function HeroLanding({
  onStart,
  onOpenDemoPreview,
  primaryHref,
  demoHref,
}: HeroLandingProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-8 sm:pb-24 sm:pt-16 xl:max-w-7xl">
      <section className="grid items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14">
        <div className="space-y-5 sm:space-y-6">
          <div className="animate-blur-in inline-flex max-w-full items-center gap-2 rounded-full border border-primary/25 bg-accent px-3 py-1 text-[11px] font-medium text-accent-foreground sm:text-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary animate-soft-pulse" />
            <span className="truncate">
              Free to Use • Works With Your Own Free AI Key
            </span>
          </div>

          <h1 className="animate-blur-in delay-75 text-3xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-[3.55rem] lg:leading-[1.06]">
            Turn your app idea into a{" "}
            <span className="text-primary">ready-to-build</span> AI coding
            setup.
          </h1>

          <p className="animate-blur-in delay-150 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Whether you are building a web app, iOS/Android app, desktop tool,
            CLI, or backend API—answer a few simple questions and download a
            custom setup that verifies its own code and gets more reliable every
            time you work with it.
          </p>

          <div className="animate-blur-in delay-225 flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
            {primaryHref ? (
              <Button
                asChild
                size="lg"
                className="h-12 w-full text-sm sm:h-11 sm:w-auto"
              >
                <Link href={primaryHref}>
                  Create My Project Setup
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                onClick={onStart}
                className="h-12 w-full text-sm sm:h-11 sm:w-auto"
              >
                Create My Project Setup
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}

            {demoHref ? (
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 w-full text-sm sm:h-11 sm:w-auto"
              >
                <Link href={demoHref}>See a Sample Output</Link>
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={onOpenDemoPreview}
                className="h-12 w-full text-sm sm:h-11 sm:w-auto"
              >
                See a Sample Output
              </Button>
            )}
          </div>

          <div className="animate-blur-in delay-300 grid grid-cols-1 gap-2 pt-2 text-xs text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-primary" />
              60-second free Gemini key guide
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-primary" />
              Checks its own code before moving on
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 shrink-0 text-primary" />
              T3 Code, Codex, Antigravity &amp; Claude Code
            </span>
          </div>
        </div>

        {/* Live folder preview card — responsive on 360px phones & wide desktops */}
        <div className="animate-blur-in delay-225 min-w-0">
          <Card className="interactive-card overflow-hidden border-border bg-card shadow-2xl shadow-black/30">
            <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 px-3.5 py-2.5 sm:px-4">
              <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground sm:text-xs">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span className="truncate">my-app-setup.zip</span>
              </div>
              <Badge
                variant="default"
                className="shrink-0 font-mono text-[10px]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-soft-pulse" />
                ready to open
              </Badge>
            </div>

            <CardContent className="space-y-4 p-4 font-mono text-[11px] leading-relaxed sm:p-5 sm:text-xs">
              <div className="space-y-1 overflow-x-auto text-muted-foreground">
                <p className="font-semibold text-foreground">my-app/</p>
                <p className="whitespace-nowrap pl-2 sm:pl-3">
                  ├── <span className="text-primary">START-HERE.md</span>{" "}
                  <span className="opacity-70">
                    — 1 copy-paste message to start
                  </span>
                </p>
                <p className="whitespace-nowrap pl-2 sm:pl-3">
                  ├── <span className="text-foreground">AGENTS.md</span>{" "}
                  <span className="opacity-70">
                    — keeps your AI focused &amp; clear
                  </span>
                </p>
                <p className="whitespace-nowrap pl-2 sm:pl-3">
                  ├── <span className="text-foreground">context/</span>{" "}
                  <span className="opacity-70">
                    — your app plan, design &amp; rules
                  </span>
                </p>
                <p className="whitespace-nowrap pl-2 sm:pl-3">
                  └── <span className="text-foreground">.agents/skills/</span>{" "}
                  <span className="opacity-70">
                    — built-in AI helpers for your app
                  </span>
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background/80 p-3 sm:p-3.5">
                <p className="mb-2 font-sans text-[11px] font-medium text-muted-foreground">
                  Built-in AI helpers included in your download:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {INCLUDED_SKILLS.map((skill) => (
                    <span
                      key={skill}
                      className="rounded border border-border bg-secondary/70 px-2 py-0.5 text-[10px] text-foreground transition-colors hover:border-primary/40 hover:text-accent-foreground sm:text-[11px]"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 font-sans text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 text-accent-foreground">
                  <FolderTree className="h-3.5 w-3.5 shrink-0" />
                  Every file connected &amp; checked
                </span>
                <span>No coding experience required</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Numbered 01-03 How It Works section */}
      <section className="mt-14 border-t border-border pt-12 sm:mt-20 sm:pt-16">
        <div className="mb-7 space-y-2 sm:mb-9">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            How It Works
          </p>
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Go from rough idea to building in three simple steps.
          </h2>
        </div>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-3">
          {HOW_IT_WORKS.map((item) => (
            <Card
              key={item.number}
              className="interactive-card flex flex-col justify-between bg-card"
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-primary/25 bg-accent font-mono text-xs font-semibold text-accent-foreground">
                    {item.number}
                  </span>
                  <Badge variant="mono">{item.monoTag}</Badge>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
