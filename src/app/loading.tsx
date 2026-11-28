import { Sparkles } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function RootLoading() {
  return (
    <div
      className="relative flex min-h-screen flex-col bg-architectural-grid"
      role="status"
      aria-label="Loading GraphFlow"
    >
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
          <div className="relative h-[2.5px] w-full overflow-hidden">
            <div className="animate-route-bar h-full w-1/2 rounded-full bg-gradient-to-r from-primary/35 via-primary to-primary-hover" />
          </div>

          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                GraphFlow
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-9 rounded-lg" />
              <Skeleton className="h-9 w-20 rounded-lg" />
              <Skeleton className="h-9 w-24 rounded-lg" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 sm:px-8 sm:pb-24 sm:pt-16 xl:max-w-7xl">
          <div className="grid items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14">
            <div className="space-y-6">
              <Skeleton className="h-7 w-72 max-w-full rounded-full" />
              <div className="space-y-3">
                <Skeleton className="h-11 w-full max-w-xl rounded-lg sm:h-14" />
                <Skeleton className="h-11 w-4/5 max-w-lg rounded-lg sm:h-14" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-4 w-full max-w-xl rounded-md" />
                <Skeleton className="h-4 w-11/12 max-w-lg rounded-md" />
                <Skeleton className="h-4 w-2/3 max-w-md rounded-md" />
              </div>
              <div className="flex flex-col gap-3 pt-1 sm:flex-row">
                <Skeleton className="h-12 w-full rounded-lg sm:h-11 sm:w-52" />
                <Skeleton className="h-12 w-full rounded-lg sm:h-11 sm:w-44" />
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-black/30">
              <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-4 py-2.5">
                <Skeleton className="h-4 w-32 rounded-md" />
                <Skeleton className="h-5 w-24 rounded-full" />
              </div>
              <div className="space-y-3 p-5">
                <Skeleton className="h-4 w-20 rounded-md" />
                <Skeleton className="h-3.5 w-64 max-w-full rounded-md" />
                <Skeleton className="h-3.5 w-56 max-w-full rounded-md" />
                <Skeleton className="h-3.5 w-60 max-w-full rounded-md" />
                <Skeleton className="h-3.5 w-52 max-w-full rounded-md" />
                <Skeleton className="h-20 w-full rounded-lg" />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
