import { Skeleton } from "@/components/ui/skeleton";

export default function SignInLoading() {
  return (
    <div
      className="relative flex min-h-screen flex-col bg-architectural-grid"
      role="status"
      aria-label="Loading sign in"
    >
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />
      <div className="relative h-[2.5px] w-full overflow-hidden">
        <div className="animate-route-bar h-full w-1/2 rounded-full bg-gradient-to-r from-primary/35 via-primary to-primary-hover" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <div className="mb-6 flex items-center justify-between">
          <Skeleton className="h-4 w-32 rounded-md" />
          <Skeleton className="h-9 w-9 rounded-lg" />
        </div>

        <div className="space-y-6 rounded-xl border border-border bg-card p-6 shadow-2xl shadow-black/25 sm:p-7">
          <div className="space-y-2">
            <Skeleton className="h-9 w-9 rounded-lg" />
            <Skeleton className="mt-2 h-8 w-44 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Skeleton className="h-11 w-full rounded-lg" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>

          <Skeleton className="h-3 w-full rounded-full" />

          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-16 rounded-md" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-20 rounded-md" />
              <Skeleton className="h-11 w-full rounded-lg" />
            </div>
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
