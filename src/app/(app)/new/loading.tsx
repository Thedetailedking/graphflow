import { Skeleton } from "@/components/ui/skeleton";

export default function NewProjectLoading() {
  return (
    <div
      className="mx-auto max-w-4xl space-y-8"
      role="status"
      aria-label="Loading guided setup"
    >
      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-border bg-card p-1.5 sm:gap-2 sm:p-2">
        {[
          { active: true, labelW: "w-16" },
          { active: false, labelW: "w-20" },
          { active: false, labelW: "w-24" },
          { active: false, labelW: "w-20" },
        ].map((step, index) => (
          <div
            key={index}
            className={
              step.active
                ? "flex min-h-10 items-center justify-center gap-2 rounded-lg bg-accent/60 px-2 py-2 ring-1 ring-primary/30 sm:justify-start sm:px-3.5"
                : "flex min-h-10 items-center justify-center gap-2 rounded-lg px-2 py-2 sm:justify-start sm:px-3.5"
            }
          >
            <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
            <Skeleton className={`hidden h-3.5 ${step.labelW} sm:block`} />
            <Skeleton className="h-3 w-10 sm:hidden" />
          </div>
        ))}
      </div>

      {/* Step 01 Header + Name Pill + 1-Click Fast-Track */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-3.5 w-36 rounded-md" />
            <Skeleton className="h-5 w-24 rounded-md" />
          </div>
          <Skeleton className="h-8 w-80 max-w-full sm:h-9" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-[440px] max-w-full rounded-md" />
            <Skeleton className="h-3.5 w-64 max-w-full rounded-md" />
          </div>
        </div>
        <Skeleton className="h-11 w-full shrink-0 sm:h-10 sm:w-56" />
      </div>

      {/* Section 1: Experience Level (3 Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-44 rounded-md" />
          <Skeleton className="h-5 w-44 rounded-full" />
        </div>

        <div className="grid gap-3.5 md:grid-cols-3">
          {[0, 1, 2].map((card) => (
            <div
              key={card}
              className="flex flex-col justify-between rounded-xl border border-border bg-card p-5"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-32 rounded-md" />
                  <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-full rounded-md" />
                  <Skeleton className="h-3 w-5/6 rounded-md" />
                </div>
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <Skeleton className="h-3 w-36 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Target AI Coding Tools (2x2 Grid) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-44 rounded-md" />
          <Skeleton className="h-3.5 w-28 rounded-md" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((tool) => (
            <div
              key={tool}
              className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-4"
            >
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-24 rounded-md" />
                  <Skeleton className="h-4 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3 w-full rounded-md" />
                <Skeleton className="h-3 w-4/5 rounded-md" />
              </div>
              <Skeleton className="mt-0.5 h-5 w-5 shrink-0 rounded" />
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: AI Provider & Key */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-36 rounded-md" />
          <Skeleton className="h-5 w-36 rounded-full" />
        </div>

        <div className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[0, 1, 2].map((provider) => (
              <div
                key={provider}
                className="space-y-2 rounded-xl border border-border bg-background/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-24 rounded-md" />
                  {provider === 0 && (
                    <Skeleton className="h-4 w-16 rounded-full" />
                  )}
                </div>
                <Skeleton className="h-3 w-full rounded-md" />
                <Skeleton className="h-3 w-3/4 rounded-md" />
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_190px]">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>

          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>

      {/* Footer CTA */}
      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-3.5 w-72 max-w-full rounded-md" />
        <Skeleton className="h-11 w-full shrink-0 sm:w-64" />
      </div>
    </div>
  );
}
