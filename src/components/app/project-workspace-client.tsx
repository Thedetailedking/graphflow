"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileCode2,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Wand2,
} from "lucide-react";
import {
  AI_PROVIDER_LIST,
  AI_PROVIDERS,
  type AiProviderId,
} from "@/ai/providers";
import type { ProjectBlueprint } from "@/domain";
import {
  buildAgentBootstrapPrompt,
  type GeneratedBundle,
  type ValidationReport,
} from "@/engine";
import { packageBundleAsZip } from "@/export";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CustomSelect } from "@/components/ui/custom-select";
import { cn } from "@/lib/utils";
import type { SavedApiKeySummary } from "@/lib/insforge/vault";

interface ProjectWorkspaceClientProps {
  projectId: string;
  stackSummary: string;
  rawSpecText: string;
  sourceFileName: string | null;
  sourceFileSize: number | null;
  hasSourceDocument: boolean;
  updatedAt: string;
  initialBlueprint: ProjectBlueprint;
  initialBundle: GeneratedBundle;
  initialValidation: ValidationReport;
  savedKeys: SavedApiKeySummary[];
  defaultProvider: AiProviderId;
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ProjectWorkspaceClient({
  projectId,
  stackSummary,
  rawSpecText,
  sourceFileName,
  sourceFileSize,
  hasSourceDocument,
  initialBlueprint,
  initialBundle,
  initialValidation,
  savedKeys,
  defaultProvider,
}: ProjectWorkspaceClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"files" | "spec">("files");
  const [blueprint, setBlueprint] =
    useState<ProjectBlueprint>(initialBlueprint);
  const [bundle, setBundle] = useState<GeneratedBundle>(initialBundle);
  const [validation, setValidation] =
    useState<ValidationReport>(initialValidation);
  const [selectedPath, setSelectedPath] = useState<string>("START-HERE.md");

  const [copiedFile, setCopiedFile] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [showBootstrapPrompt, setShowBootstrapPrompt] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Quick tweak state
  const [tweakText, setTweakText] = useState("");
  const [tweakProvider, setTweakProvider] = useState<AiProviderId>(
    savedKeys.find((k) => k.provider === defaultProvider)?.provider ??
      savedKeys[0]?.provider ??
      defaultProvider,
  );
  const [tweakApiKey, setTweakApiKey] = useState("");
  const [isTweaking, setIsTweaking] = useState(false);
  const [tweakNotice, setTweakNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Delete state
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeFile =
    bundle.files.find((f) => f.path === selectedPath) ?? bundle.files[0]!;

  const bootstrapPrompt = useMemo(
    () => buildAgentBootstrapPrompt(blueprint),
    [blueprint],
  );

  const savedKeyForTweak = savedKeys.find((k) => k.provider === tweakProvider);

  async function handleDownloadZip() {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const packaged = await packageBundleAsZip(bundle);
      const blob = new Blob([new Uint8Array(packaged.bytes)], {
        type: "application/zip",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = packaged.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not export ZIP archive.",
      );
    } finally {
      setIsExporting(false);
    }
  }

  async function handleCopy(text: string, which: "file" | "prompt" | "spec") {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "file") {
        setCopiedFile(true);
        setTimeout(() => setCopiedFile(false), 1800);
      } else if (which === "prompt") {
        setCopiedPrompt(true);
        setTimeout(() => setCopiedPrompt(false), 1800);
      } else {
        setCopiedSpec(true);
        setTimeout(() => setCopiedSpec(false), 1800);
      }
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleQuickTweak(e: React.FormEvent) {
    e.preventDefault();
    if (tweakText.trim().length < 3) return;

    if (!savedKeyForTweak && tweakApiKey.trim().length < 8) {
      setErrorMessage(
        `Enter a ${AI_PROVIDERS[tweakProvider].name} API key or save one in Settings to apply tweaks.`,
      );
      return;
    }

    setIsTweaking(true);
    setErrorMessage(null);
    setTweakNotice(null);

    try {
      const credentials = savedKeyForTweak
        ? { provider: tweakProvider, useSavedKey: true as const }
        : { provider: tweakProvider, apiKey: tweakApiKey.trim() };

      const res = await fetch("/api/tweak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credentials,
          currentBlueprint: blueprint,
          tweakRequest: tweakText.trim(),
          projectId,
        }),
      });
      const rawText = await res.text();
      let data: {
        blueprint?: ProjectBlueprint;
        bundle?: GeneratedBundle;
        validation?: ValidationReport;
        error?: string;
      };
      try {
        data = JSON.parse(rawText) as typeof data;
      } catch {
        throw new Error(
          res.status === 504 || rawText.toLowerCase().includes("timeout")
            ? "The AI provider took too long to respond. Please try applying the tweak again."
            : "Unexpected server response while applying tweak. Please try again.",
        );
      }
      if (!res.ok || !data.blueprint || !data.bundle || !data.validation) {
        throw new Error(data.error || "Could not apply tweak.");
      }

      setBlueprint(data.blueprint);
      setBundle(data.bundle);
      setValidation(data.validation);
      setTweakText("");
      setTweakNotice("Workspace updated and saved to your account.");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not apply tweak.";
      setErrorMessage(
        err instanceof Error &&
          (err.name === "AbortError" || msg.toLowerCase().includes("abort"))
          ? "The AI provider took too long to respond and the request timed out. Please try applying the tweak again."
          : msg,
      );
    } finally {
      setIsTweaking(false);
    }
  }

  async function handleDeleteProject() {
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not delete project.");
      }
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not delete project.",
      );
      setIsDeleting(false);
    }
  }

  return (
    <div className="animate-step-in space-y-6">
      {/* Top Breadcrumb + Primary Export CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Projects
            </Link>
            <span className="text-border">·</span>
            <span className="font-mono text-xs uppercase tracking-widest text-primary">
              04 · Workspace Ready
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {blueprint.project.name}
            </h1>
            <Badge variant="default" className="text-[11px]">
              <ShieldCheck className="h-3 w-3" />
              {validation.valid ? "Verified" : `${validation.errorCount} issues`}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {stackSummary} · {bundle.files.length} generated files
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          disabled={isExporting || !validation.valid}
          onClick={handleDownloadZip}
          className="h-11 w-full sm:w-auto"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Packaging…
            </>
          ) : (
            <>
              <Download className="h-4 w-4" />
              Download ZIP
            </>
          )}
        </Button>
      </div>

      {/* Clean 2-View Switcher */}
      <div className="flex items-center gap-1 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("files")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
            activeTab === "files"
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
          )}
        >
          <FileCode2 className="h-3.5 w-3.5" />
          Files &amp; Setup
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("spec")}
          className={cn(
            "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
            activeTab === "spec"
              ? "bg-accent text-accent-foreground"
              : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
          )}
        >
          <FileText className="h-3.5 w-3.5" />
          Original Spec &amp; History
        </button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      {tweakNotice && (
        <div className="rounded-xl border border-primary/30 bg-accent/60 px-4 py-3 text-xs text-accent-foreground">
          {tweakNotice}
        </div>
      )}

      {activeTab === "files" ? (
        <div className="space-y-6">
          {/* Collapsible 1-Click Bootstrap Prompt */}
          <Card className="border-primary/25 bg-card">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowBootstrapPrompt((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-2 text-left text-xs font-semibold text-foreground sm:text-sm"
                >
                  <Terminal className="h-4 w-4 text-primary" />
                  <span>First Prompt for Your AI Coding Tool</span>
                  {showBootstrapPrompt ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCopy(bootstrapPrompt, "prompt")}
                  className="h-8 text-xs"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Prompt
                    </>
                  )}
                </Button>
              </div>

              {showBootstrapPrompt && (
                <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground">
                  {bootstrapPrompt}
                </pre>
              )}
            </CardContent>
          </Card>

          {/* Clean File Browser */}
          <div className="space-y-4 lg:grid lg:grid-cols-[270px_1fr] lg:gap-5 lg:space-y-0">
            <div className="lg:hidden">
              <CustomSelect
                ariaLabel="Choose a generated file"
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

            <Card className="hidden h-fit max-h-[580px] overflow-auto bg-card lg:block">
              <CardContent className="space-y-1 p-3">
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

            <Card className="overflow-hidden bg-card">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-3">
                <span className="truncate font-mono text-xs font-semibold text-foreground">
                  {activeFile.path}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleCopy(activeFile.content, "file")}
                  className="h-8 shrink-0 text-xs"
                >
                  {copiedFile ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
              <CardContent className="p-0">
                <pre className="max-h-[540px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-foreground">
                  {activeFile.content || "(empty placeholder)"}
                </pre>
              </CardContent>
            </Card>
          </div>

          {/* Compact Quick Tweak Bar */}
          <Card className="bg-card">
            <CardContent className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Wand2 className="h-3.5 w-3.5 text-primary" />
                  <span>Quick Tweak</span>
                  <span className="font-normal text-muted-foreground">
                    — updates and auto-saves your workspace
                  </span>
                </div>

                {savedKeys.length > 1 && (
                  <CustomSelect
                    ariaLabel="Provider for quick tweak"
                    size="sm"
                    value={tweakProvider}
                    onChange={(val) => setTweakProvider(val as AiProviderId)}
                    options={AI_PROVIDER_LIST.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                  />
                )}
              </div>

              <form
                onSubmit={handleQuickTweak}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={tweakText}
                  onChange={(e) => setTweakText(e.target.value)}
                  placeholder="e.g., Add Paystack billing and webhook rules, or switch auth to magic links…"
                  className="h-11 flex-1 rounded-lg border border-input bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-sm"
                />
                {!savedKeyForTweak && (
                  <input
                    type="password"
                    value={tweakApiKey}
                    onChange={(e) => setTweakApiKey(e.target.value)}
                    placeholder={`${AI_PROVIDERS[tweakProvider].name} key`}
                    className="h-11 rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:w-52 sm:text-xs"
                  />
                )}
                <Button
                  type="submit"
                  disabled={isTweaking || tweakText.trim().length < 3}
                  className="h-11 sm:h-10"
                >
                  {isTweaking ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Updating…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Apply Tweak
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* View 2: Original Spec & Uploaded Document History */
        <div className="space-y-6">
          {hasSourceDocument && sourceFileName && (
            <Card className="border-primary/25 bg-card">
              <CardContent className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-accent text-accent-foreground">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      {sourceFileName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Original uploaded specification{" "}
                      {sourceFileSize ? `· ${formatBytes(sourceFileSize)}` : ""}
                    </p>
                  </div>
                </div>

                <Button
                  asChild
                  variant="secondary"
                  size="sm"
                  className="h-10 w-full sm:w-auto"
                >
                  <a href={`/api/projects/${projectId}/document`} download>
                    <Download className="h-4 w-4" />
                    Download Original File
                  </a>
                </Button>
              </CardContent>
            </Card>
          )}

          <Card className="overflow-hidden bg-card">
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3">
              <span className="text-xs font-semibold text-foreground">
                Saved Specification Text
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleCopy(rawSpecText, "spec")}
                className="h-8 text-xs"
              >
                {copiedSpec ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-primary" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Spec
                  </>
                )}
              </Button>
            </div>
            <CardContent className="p-0">
              <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap p-5 font-sans text-sm leading-relaxed text-foreground">
                {rawSpecText}
              </pre>
            </CardContent>
          </Card>

          <div className="flex items-center justify-end border-t border-border pt-5">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-destructive">
                  Permanently delete this project and its uploaded file?
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isDeleting}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isDeleting}
                  onClick={handleDeleteProject}
                >
                  {isDeleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    "Confirm Delete"
                  )}
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(true)}
                className="text-xs text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Project
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
