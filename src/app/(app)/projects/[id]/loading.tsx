import { Skeleton } from "@/components/ui/skeleton";

export default function ProjectWorkspaceLoading() {
  const fileTreeWidths = [
    "w-28",
    "w-24",
    "w-24",
    "w-32",
    "w-40",
    "w-36",
    "w-32",
    "w-44",
    "w-36",
    "w-28",
  ];

  const codeLineWidths = [
    "w-52",
    "w-full",
    "w-11/12",
    "w-3/4",
    "w-40",
    "w-full",
    "w-5/6",
    "w-10/12",
    "w-2/3",
    "w-48",
    "w-full",
    "w-4/5",
  ];

  return (
    <div
      className="space-y-6"
      role="status"
      aria-label="Loading project workspace"
    >
      {/* Breadcrumb + Title + Verified Badge + Download ZIP CTA */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Skeleton className="h-3.5 w-24 rounded-md" />
            <Skeleton className="h-3.5 w-36 rounded-md" />
          </div>
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-8 w-56 sm:h-9 sm:w-64" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-11 w-full shrink-0 sm:w-40" />
      </div>

      {/* 2-View Switcher */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Skeleton className="h-9 w-32 rounded-lg" />
        <Skeleton className="h-9 w-44 rounded-lg" />
      </div>

      {/* Collapsible First Prompt Card */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/25 bg-card p-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-56 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-8 w-28 rounded-lg" />
      </div>

      {/* File Browser */}
      <div className="space-y-4 lg:grid lg:grid-cols-[270px_1fr] lg:gap-5 lg:space-y-0">
        {/* Mobile select placeholder */}
        <Skeleton className="h-11 w-full rounded-lg lg:hidden" />

        {/* Desktop File Tree Sidebar */}
        <div className="hidden space-y-1.5 rounded-xl border border-border bg-card p-3 lg:block">
          {fileTreeWidths.map((width, idx) => (
            <div
              key={idx}
              className={
                idx === 0
                  ? "flex items-center gap-2 rounded-md bg-accent/50 px-2.5 py-2"
                  : "flex items-center gap-2 rounded-md px-2.5 py-2"
              }
            >
              <Skeleton className="h-3.5 w-3.5 shrink-0 rounded" />
              <Skeleton className={`h-3.5 ${width} rounded-md`} />
            </div>
          ))}
        </div>

        {/* Code Preview Panel */}
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/40 px-4 py-3">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
          <div className="space-y-3 p-5">
            {codeLineWidths.map((width, idx) => (
              <Skeleton
                key={idx}
                className={
                  idx === 0 || idx === 4 || idx === 9
                    ? `h-4 ${width} rounded-md`
                    : `h-3 ${width} rounded-md`
                }
              />
            ))}
          </div>
        </div>
      </div>

      {/* Quick Tweak Bar */}
      <div className="space-y-3 rounded-xl border border-border bg-card p-5">
        <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Skeleton className="h-11 flex-1 rounded-lg sm:h-10" />
          <Skeleton className="h-11 w-full rounded-lg sm:h-10 sm:w-32" />
        </div>
      </div>
    </div>
  );
}
