"use client";

import { Loader2Icon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PERIODS, type Period, type PeriodKey } from "@/lib/analytics";

/** The Analytics period in the URL: ?period (left out for today), and ?from&to for picked dates. */
export function PeriodFilter({ period, today, city }: { period: Period; today: string; city?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function go(key: PeriodKey, from = period.from, to = period.to) {
    const params = new URLSearchParams();
    if (key !== "today") params.set("period", key);
    if (key === "custom") {
      params.set("from", from);
      params.set("to", to);
    }
    if (city) params.set("city", city);
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  // Typing a year sends 0002, 0020, 0202… first: wait for a whole one.
  const isWholeDate = (value: string) => /^20\d\d-\d\d-\d\d$/.test(value);

  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
      <Select value={period.key} onValueChange={(v) => go(v as PeriodKey)}>
        <SelectTrigger className="h-9 w-full bg-card sm:w-44" aria-label="Period">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {PERIODS.map((p) => (
            <SelectItem key={p.value} value={p.value}>
              {p.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {period.key === "custom" && (
        // Keyed by the dates so both boxes show the URL's again after each change.
        <span key={`${period.from}_${period.to}`} className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="From"
            defaultValue={period.from}
            max={today}
            onChange={(e) => isWholeDate(e.target.value) && go("custom", e.target.value)}
            className="h-9 w-full bg-card sm:w-40"
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="To"
            defaultValue={period.to}
            min={period.from}
            max={today}
            onChange={(e) => isWholeDate(e.target.value) && go("custom", period.from, e.target.value)}
            className="h-9 w-full bg-card sm:w-40"
          />
        </span>
      )}
      {isPending && <Loader2Icon className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />}
    </div>
  );
}
