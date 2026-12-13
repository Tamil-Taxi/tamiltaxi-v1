import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder for a Settings tab: header with the search, then section cards (explanation beside the fields). */
export default function SettingsLoading() {
  return (
    <div aria-busy="true" aria-label="Loading settings" className="grid gap-5">
      <div className="mb-1 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-full sm:w-80" />
      </div>
      {Array.from({ length: 2 }, (_, i) => (
        <Card key={i} className="gap-0 py-0">
          <div className="grid xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
            <div className="grid content-start gap-3 border-b p-5 xl:border-r xl:border-b-0">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
            <div className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 2xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, j) => (
                <Skeleton key={j} className="h-16 w-full" />
              ))}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
