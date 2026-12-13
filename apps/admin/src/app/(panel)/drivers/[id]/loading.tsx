import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function DetailLoading() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <Skeleton className="mb-3 h-4 w-32" />
      <div className="mb-6 flex items-center gap-3">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
      </div>
      <div className="mb-6 flex gap-6 border-b pb-2.5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-4 w-16" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, i) => (
          <Card key={i} className="gap-3 px-4">
            <Skeleton className="h-5 w-32" />
            {Array.from({ length: 6 }, (_, j) => (
              <Skeleton key={j} className="h-7 w-full" />
            ))}
          </Card>
        ))}
      </div>
    </div>
  );
}
