import { Skeleton } from "@/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <div
      className="mx-auto max-w-3xl space-y-8"
      role="status"
      aria-label="Loading settings"
    >
      {/* Header */}
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-20 rounded-md" />
        <Skeleton className="h-8 w-80 max-w-full sm:h-9" />
        <Skeleton className="h-4 w-96 max-w-full rounded-md" />
      </div>

      {/* Card 1: Encrypted API Key Vault */}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-4 rounded" />
            <Skeleton className="h-4 w-56 rounded-md" />
          </div>
          <Skeleton className="h-3.5 w-full rounded-md" />
          <Skeleton className="h-3.5 w-3/4 rounded-md" />
        </div>

        <div className="space-y-3">
          {[0, 1, 2].map((provider) => (
            <div
              key={provider}
              className="space-y-3 rounded-xl border border-border bg-background/60 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-4 w-28 rounded-md" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-16 rounded-md" />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Skeleton className="h-11 flex-1 rounded-lg sm:h-9" />
                <Skeleton className="h-11 w-full rounded-lg sm:h-9 sm:w-44" />
                <Skeleton className="h-11 w-full rounded-lg sm:h-9 sm:w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Card 2: Account Profile */}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-32 rounded-md" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-20 rounded-md" />
            <Skeleton className="h-11 w-full rounded-lg sm:h-10" />
          </div>
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-24 rounded-md" />
            <Skeleton className="h-11 w-full rounded-lg sm:h-10" />
          </div>
        </div>

        <div className="space-y-1.5">
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>

      {/* Card 3: Default Project Preferences */}
      <div className="space-y-5 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-4 w-48 rounded-md" />
        </div>

        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-40 rounded-md" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((lvl) => (
              <div
                key={lvl}
                className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5"
              >
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-3 w-full rounded-md" />
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-36 rounded-md" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-20 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-lg" />
          </div>
        </div>

        <div className="space-y-2.5">
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-9 w-32 rounded-lg" />
            <Skeleton className="h-9 w-24 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Save Changes Button */}
      <div className="flex justify-end">
        <Skeleton className="h-11 w-full rounded-lg sm:w-40" />
      </div>
    </div>
  );
}
