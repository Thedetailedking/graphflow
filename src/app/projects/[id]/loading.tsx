import { AppShellSkeleton, Skeleton } from "@/components/ui/skeleton";

export default function ProjectWorkspaceLoading() {
  return (
    <AppShellSkeleton>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-52" />
          </div>
          <Skeleton className="h-11 w-full sm:w-40" />
        </div>

        <div className="flex gap-2 border-b border-border pb-3">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-44" />
        </div>

        <div className="space-y-4 lg:grid lg:grid-cols-[270px_1fr] lg:gap-5 lg:space-y-0">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      </div>
    </AppShellSkeleton>
  );
}
