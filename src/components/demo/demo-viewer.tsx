"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileCode2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createBlueprintFromPreset, type StackPresetId } from "@/domain";
import { renderProjectBundle, validateGeneratedBundle } from "@/engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const DEMO_SAMPLES: readonly {
  presetId: StackPresetId;
  label: string;
  projectName: string;
  tagline: string;
  overview: string;
  inspirationSources?: readonly string[];
}[] = [
  {
    presetId: "nextjs-supabase",
    label: "Web · Supabase",
    projectName: "CareFlow Clinic",
    tagline: "Patient booking, doctor notes, and clinic billing portal",
    overview:
      "Web app for a clinic where receptionists book appointments and doctors record visit notes.",
    inspirationSources: [
      "https://linear.app",
      "Crisp daylight & obsidian contrast, zero native dropdowns, smooth shimmer skeletons",
    ],
  },
  {
    presetId: "nextjs-insforge",
    label: "Web · InsForge",
    projectName: "GraceConnect Hub",
    tagline: "Community directory, event RSVPs, and volunteer rotas",
    overview:
      "Community portal built with Next.js and InsForge for members and team leaders.",
  },
  {
    presetId: "expo-supabase",
    label: "Mobile · iOS & Android",
    projectName: "FieldPulse Mobile",
    tagline: "Offline-friendly iOS & Android field service checklist app",
    overview:
      "Mobile app built with Expo and Supabase for technicians to complete job checklists on iOS and Android.",
  },
  {
    presetId: "tauri-desktop",
    label: "Desktop · Tauri",
    projectName: "VaultNote Studio",
    tagline: "Local-first cross-platform desktop workspace for researchers",
    overview:
      "Fast Windows, macOS, and Linux desktop app built with Tauri v2, React, and local SQLite.",
  },
  {
    presetId: "node-cli",
    label: "CLI · TypeScript",
    projectName: "ShipCheck CLI",
    tagline: "Pre-deploy environment & migration verifier CLI tool",
    overview:
      "Cross-platform developer CLI built with TypeScript that validates configs and outputs JSON or human summaries.",
  },
  {
    presetId: "python-fastapi",
    label: "API · Python",
    projectName: "LedgerPulse API",
    tagline: "Headless invoice and webhook automation service",
    overview:
      "Backend-only Python FastAPI service with no frontend UI and automatic webhook retries.",
  },
];

export function DemoViewer() {
  const [presetId, setPresetId] = useState<StackPresetId>("nextjs-supabase");
  const [selectedPath, setSelectedPath] = useState<string>("START-HERE.md");

  const { bundle, validation } = useMemo(() => {
    const sample =
      DEMO_SAMPLES.find((s) => s.presetId === presetId) ?? DEMO_SAMPLES[0]!;
    const baseBp = createBlueprintFromPreset({
      projectName: sample.projectName,
      tagline: sample.tagline,
      overview: sample.overview,
      presetId: sample.presetId,
      builderProfile: "first-time",
      agentTargets: ["t3-code", "codex"],
    });
    const bp =
      baseBp.stack.hasUi && baseBp.ui && sample.inspirationSources
        ? {
            ...baseBp,
            ui: {
              ...baseBp.ui,
              inspirationSources: [...sample.inspirationSources],
            },
          }
        : baseBp;
    const rendered = renderProjectBundle(bp);
    const report = validateGeneratedBundle(rendered);
    return { bundle: rendered, validation: report };
  }, [presetId]);

  const activeFile =
    bundle.files.find((f) => f.path === selectedPath) ?? bundle.files[0]!;

  return (
    <div className="relative min-h-screen bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Isolated Read-Only Header — Zero wizard step links! */}
        <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Link>

            <div className="flex items-center gap-2">
              <Badge variant="outline" className="hidden sm:inline-flex">
                Read-Only Sample
              </Badge>
              <ThemeToggle />
              <Button asChild size="sm" className="h-9">
                <Link href="/sign-up">
                  Create Free Account
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8 xl:max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Sample Output Preview
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {bundle.blueprint.project.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Browse the exact files GraphFlow generates. Sign up free to
                generate, customize, and download your own project setup.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DEMO_SAMPLES.map((sample) => (
                <button
                  key={sample.presetId}
                  type="button"
                  onClick={() => {
                    setPresetId(sample.presetId);
                    setSelectedPath("START-HERE.md");
                  }}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-2 font-mono text-xs transition-colors",
                    presetId === sample.presetId
                      ? "border-primary bg-primary text-primary-foreground font-semibold"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:grid lg:grid-cols-[280px_1fr] lg:gap-5 lg:space-y-0">
            {/* Mobile Custom File Picker */}
            <div className="lg:hidden">
              <CustomSelect
                ariaLabel="Choose a sample file"
                value={activeFile.path}
                onChange={setSelectedPath}
                mono
                icon={<FileCode2 className="h-3.5 w-3.5" />}
                options={bundle.files.map((file) => ({
                  value: file.path,
                  label: file.path,
                }))}
              />
            </div>

            {/* Desktop File List */}
            <Card className="hidden h-fit max-h-[560px] overflow-auto bg-card lg:block">
              <CardContent className="space-y-1 p-3">
                <div className="mb-2 flex items-center justify-between px-2 py-1">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    {bundle.files.length} Files
                  </span>
                  <Badge variant="default" className="text-[10px]">
                    <ShieldCheck className="h-3 w-3" />
                    {validation.errorCount === 0 ? "Verified" : "Check"}
                  </Badge>
                </div>
                {bundle.files.map((file) => (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors",
                      file.path === activeFile.path
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                    )}
                  >
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="truncate">{file.path}</span>
                  </button>
                ))}
              </CardContent>
            </Card>

            {/* File Content Viewer */}
            <Card className="overflow-hidden bg-card">
              <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3">
                <span className="font-mono text-xs font-semibold text-foreground">
                  {activeFile.path}
                </span>
                <Badge variant="outline">Read-only preview</Badge>
              </div>
              <CardContent className="p-0">
                <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-foreground">
                  {activeFile.content || "(empty folder placeholder)"}
                </pre>
              </CardContent>
            </Card>
          </div>

          <Card className="border-primary/25 bg-accent/40">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Ready to generate this for your own app idea?
                </p>
                <p className="text-xs text-muted-foreground">
                  Create a free account to upload specs, save past projects, and
                  download ready-to-open ZIPs.
                </p>
              </div>
              <Button asChild size="lg" className="h-11 w-full sm:w-auto">
                <Link href="/sign-up">
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
