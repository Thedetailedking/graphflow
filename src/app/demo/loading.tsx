import { Skeleton } from "@/components/ui/skeleton";

export default function DemoLoading() {
  return (
    <div
      className="relative flex min-h-screen flex-col bg-architectural-grid"
      role="status"
      aria-label="Loading sample output"
    >
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
          <div className="relative h-[2.5px] w-full overflow-hidden">
            <div className="animate-route-bar h-full w-1/2 rounded-full bg-gradient-to-r from-primary/35 via-primary to-primary-hover" />
          </div>

          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            <Skeleton className="h-4 w-16 rounded-md" />
            <div className="flex items-center gap-2">
              <Skeleton className="hidden h-5 w-28 rounded-full sm:block" />
              <Skeleton className="h-9 w-9 rounded-lg" />
              <Skeleton className="h-9 w-36 rounded-lg" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8 xl:max-w-7xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-36 rounded-md" />
              <Skeleton className="h-8 w-56 sm:h-9" />
              <Skeleton className="h-4 w-96 max-w-full rounded-md" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Skeleton className="h-9 w-32 rounded-lg" />
              <Skeleton className="h-9 w-32 rounded-lg" />
              <Skeleton className="h-9 w-36 rounded-lg" />
            </div>
          </div>

          {/* Interactive Flow Strip Skeleton */}
          <div className="space-y-3 rounded-xl border border-border bg-card/85 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-40 rounded-md" />
                <Skeleton className="h-3 w-72 max-w-full rounded-md" />
              </div>
              <Skeleton className="h-5 w-32 rounded-full" />
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {[0, 1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className="space-y-2 rounded-xl border border-border bg-background/60 p-3"
                >
                  <Skeleton className="h-3 w-20 rounded-md" />
                  <Skeleton className="h-3.5 w-24 rounded-md" />
                  <Skeleton className="h-3 w-full rounded-md" />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:grid lg:grid-cols-[280px_1fr] lg:gap-5 lg:space-y-0">
            <Skeleton className="h-11 w-full rounded-lg lg:hidden" />

            <div className="hidden space-y-2 rounded-xl border border-border bg-card p-3 lg:block">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <Skeleton key={idx} className="h-7 w-full rounded-md" />
              ))}
            </div>

            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-3">
                <Skeleton className="h-4 w-32 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
              <div className="space-y-3 p-5">
                <Skeleton className="h-4 w-48 rounded-md" />
                <Skeleton className="h-3 w-full rounded-md" />
                <Skeleton className="h-3 w-11/12 rounded-md" />
                <Skeleton className="h-3 w-4/5 rounded-md" />
                <Skeleton className="h-3 w-full rounded-md" />
                <Skeleton className="h-3 w-3/4 rounded-md" />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
