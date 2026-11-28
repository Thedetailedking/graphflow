import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading workspace">
      {/* Calm Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-20 rounded-md" />
          <Skeleton className="h-8 w-60 sm:h-9 sm:w-72" />
          <Skeleton className="h-4 w-96 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-11 w-full shrink-0 sm:w-36" />
      </div>

      {/* Vault Status Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
          <Skeleton className="h-4 w-72 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-full shrink-0 sm:w-28" />
      </div>

      {/* Project Cards Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { titleW: "w-44", stackW: "w-56", badgeW: "w-28" },
          { titleW: "w-36", stackW: "w-48", badgeW: "w-24" },
          { titleW: "w-48", stackW: "w-52", badgeW: "w-32" },
        ].map((card, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-5 rounded-xl border border-border bg-card p-5"
          >
            <div className="space-y-2.5">
              <Skeleton className={`h-5 ${card.titleW} rounded-md`} />
              <Skeleton className={`h-3.5 ${card.stackW} rounded-md`} />
              <div className="flex items-center gap-2 pt-1">
                <Skeleton className="h-4 w-20 rounded-md" />
                <Skeleton className={`h-5 ${card.badgeW} rounded-full`} />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
              <Skeleton className="h-9 flex-1 rounded-lg" />
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
