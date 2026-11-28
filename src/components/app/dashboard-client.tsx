"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  FileText,
  FolderOpen,
  KeyRound,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ProjectSummary } from "@/lib/insforge/projects";
import type { SavedApiKeySummary } from "@/lib/insforge/vault";

interface DashboardClientProps {
  firstName: string;
  initialProjects: ProjectSummary[];
  savedKeys: SavedApiKeySummary[];
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function DashboardClient({
  firstName,
  initialProjects,
  savedKeys,
}: DashboardClientProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [query, setQuery] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.stackSummary.toLowerCase().includes(q) ||
        (p.sourceFileName?.toLowerCase().includes(q) ?? false),
    );
  }, [projects, query]);

  async function handleDelete(projectId: string) {
    setDeletingId(projectId);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || "Could not delete project.");
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not delete project.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="animate-step-in space-y-8">
      {/* Calm Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-widest text-primary">
            Workspace
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Open a past project setup, re-download its ZIP or original spec, or
            start a new one.
          </p>
        </div>

        <Button asChild size="lg" className="h-11 w-full sm:w-auto">
          <Link href="/new">
            <Plus className="h-4 w-4" />
            New Project
          </Link>
        </Button>
      </div>

      {/* Subtle Vault Status Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-accent text-accent-foreground">
            <KeyRound className="h-4 w-4" />
          </span>
          <div className="text-xs sm:text-sm">
            {savedKeys.length > 0 ? (
              <p className="text-foreground">
                <span className="font-medium">
                  {savedKeys.length} encrypted API{" "}
                  {savedKeys.length === 1 ? "key" : "keys"} saved
                </span>
                <span className="text-muted-foreground">
                  {" "}
                  — ready for 1-click generation.
                </span>
              </p>
            ) : (
              <p className="text-muted-foreground">
                No saved API keys yet. Save one encrypted in Settings or paste a
                key per session.
              </p>
            )}
          </div>
        </div>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 w-full shrink-0 sm:w-auto"
        >
          <Link href="/settings">
            {savedKeys.length > 0 ? "Manage Keys" : "Open Settings"}
          </Link>
        </Button>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      {/* Search when 4+ projects */}
      {projects.length >= 4 && (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter projects…"
            className="h-11 w-full rounded-lg border border-input bg-card pl-10 pr-9 text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Empty State or Project Cards */}
      {projects.length === 0 ? (
        <Card className="bg-card">
          <CardContent className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-primary/30 bg-accent text-accent-foreground">
              <FolderOpen className="h-5 w-5" />
            </span>
            <div className="max-w-md space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                No projects yet
              </h2>
              <p className="text-sm text-muted-foreground">
                Upload a spec or describe your app idea. GraphFlow saves every
                project and uploaded document here automatically.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
              <Button asChild size="lg" className="h-11">
                <Link href="/new">
                  <Plus className="h-4 w-4" />
                  Create Your First Project
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-11">
                <Link href="/settings">Configure Preferences</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="bg-card">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No projects match &ldquo;{query}&rdquo;.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project) => {
            const isConfirming = confirmDeleteId === project.id;
            const isDeleting = deletingId === project.id;

            return (
              <Card
                key={project.id}
                className="interactive-card flex flex-col justify-between bg-card"
              >
                <CardContent className="flex flex-1 flex-col justify-between gap-5 p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/projects/${project.id}`}
                        className="line-clamp-1 text-base font-semibold text-foreground transition-colors hover:text-primary"
                      >
                        {project.name}
                      </Link>
                    </div>

                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {project.stackSummary}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatDate(project.updatedAt)}
                      </span>
                      {project.sourceFileName && (
                        <Badge
                          variant="outline"
                          className="max-w-[180px] truncate font-mono text-[10px]"
                        >
                          <FileText className="h-3 w-3 shrink-0" />
                          <span className="truncate">
                            {project.sourceFileName}
                          </span>
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                    {isConfirming ? (
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs text-destructive">
                          Delete project?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 px-2.5 text-xs"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isDeleting}
                            onClick={() => handleDelete(project.id)}
                            className="h-8 px-2.5 text-xs"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              "Delete"
                            )}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <Button
                          asChild
                          variant="secondary"
                          size="sm"
                          className="h-9 flex-1 justify-between"
                        >
                          <Link href={`/projects/${project.id}`}>
                            <span>Open Workspace</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setConfirmDeleteId(project.id)}
                          className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${project.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
