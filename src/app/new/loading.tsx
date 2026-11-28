import { AppShellSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function NewProjectLoading() {
  return (
    <AppShellSkeleton>
      <div className="mx-auto max-w-4xl space-y-8">
        {/* Stepper Bar Skeleton */}
        <div className="grid grid-cols-4 gap-2 rounded-xl border border-border bg-card p-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-8 w-72" />
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
          <Skeleton className="h-10 w-full sm:w-52" />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>

        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    </AppShellSkeleton>
  );
}
