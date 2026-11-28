"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { SAMPLE_SPECS } from "@/ingest/sample-specs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StepSpecInputProps {
  specText: string;
  specFileName: string | null;
  hasApiKey: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onChangeSpecText: (text: string, fileName?: string | null) => void;
  onBack: () => void;
  onAnalyze: () => void;
  onDirectGenerate: () => void;
  onOpenOnboardingForKey: () => void;
}

export function StepSpecInput({
  specText,
  specFileName,
  hasApiKey,
  isBusy,
  errorMessage,
  onChangeSpecText,
  onBack,
  onAnalyze,
  onDirectGenerate,
  onOpenOnboardingForKey,
}: StepSpecInputProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const wordCount = specText.trim()
    ? specText.trim().split(/\s+/).length
    : 0;
  const isReady = specText.trim().length >= 20;

  async function handleFile(file: File) {
    setUploadError(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/ingest", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as {
        text?: string;
        fileName?: string;
        error?: string;
      };
      if (!response.ok || !data.text) {
        setUploadError(
          data.error ?? "Could not extract text from that file.",
        );
        return;
      }
      onChangeSpecText(data.text, data.fileName ?? file.name);
    } catch {
      setUploadError("Network error while reading the file. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="animate-step-in mx-auto max-w-4xl space-y-7 px-4 py-8 sm:space-y-8 sm:px-8 sm:py-10">
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">
          02 · Your App Idea
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Describe what you are building
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Paste anything from a 1-paragraph idea to a full PRD, upload a
          document, or click one of the sample specs below to test-drive.
        </p>
      </div>

      {/* Clickable Sample Specs */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Or try a sample specification
          </span>
          <span className="text-xs text-muted-foreground">
            Draft auto-saves in your browser
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {SAMPLE_SPECS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() =>
                onChangeSpecText(sample.specText, `${sample.id}.md`)
              }
              className="interactive-card flex cursor-pointer flex-col justify-between rounded-xl border border-border bg-card p-4 text-left"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {sample.title}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {sample.summary}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between pt-2">
                <Badge variant="mono">{sample.badge}</Badge>
                <span className="text-[11px] font-medium text-primary">
                  Load →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Drag & drop file upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) void handleFile(dropped);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors",
          isDragging
            ? "border-primary bg-accent"
            : "border-border bg-card/60 hover:border-[var(--border-strong)]",
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".docx,.pdf,.md,.txt"
          className="hidden"
          onChange={(e) => {
            const chosen = e.target.files?.[0];
            if (chosen) void handleFile(chosen);
            e.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
          {isUploading ? (
            <span className="inline-flex items-center gap-2 text-accent-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Extracting text from document…
            </span>
          ) : (
            <>
              <FileUp className="h-4 w-4 text-primary" />
              <span>
                Drop a <code className="font-mono text-foreground">.docx</code>,{" "}
                <code className="font-mono text-foreground">.pdf</code>,{" "}
                <code className="font-mono text-foreground">.md</code>, or{" "}
                <code className="font-mono text-foreground">.txt</code> file
                here
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                Browse File
              </Button>
            </>
          )}
        </div>
        {uploadError && (
          <p className="text-xs text-destructive">{uploadError}</p>
        )}
      </div>

      {/* Spec Textarea */}
      <Card className="bg-card">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileText className="h-3.5 w-3.5 text-primary" />
              {specFileName ? `Loaded: ${specFileName}` : "Project Specification"}
            </span>
            <span className="font-mono">{wordCount} words</span>
          </div>
          <textarea
            value={specText}
            onChange={(e) => onChangeSpecText(e.target.value, specFileName)}
            rows={10}
            placeholder="Example: I want to build a web app for a local dental clinic where receptionists book appointments, doctors record visit notes, and patients get reminders..."
            className="w-full resize-y rounded-lg border border-input bg-background p-3.5 text-base leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
          />
        </CardContent>
      </Card>

      {!hasApiKey && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-accent/60 px-4 py-3 text-xs text-accent-foreground">
          <span>
            Add your free Gemini (or OpenAI / Anthropic) API key in Step 1 to
            run live AI analysis and generation.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenOnboardingForKey}
          >
            Add API Key
          </Button>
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
          Back
        </Button>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="secondary"
            disabled={!isReady || !hasApiKey || isBusy}
            onClick={onDirectGenerate}
            className="h-11 w-full sm:h-10 sm:w-auto"
          >
            <Wand2 className="h-4 w-4" />
            Skip Questions &amp; Generate
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={!isReady || !hasApiKey || isBusy}
            onClick={onAnalyze}
            className="h-11 w-full sm:w-auto"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing Spec…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze &amp; Clarify
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
