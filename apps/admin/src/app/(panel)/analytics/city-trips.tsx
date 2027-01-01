import { ChartColumnIcon, MapPinIcon } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/common/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { bucketLabel, cityHref, cityKey, hasAny, periodText, share, type Period } from "@/lib/analytics";
import { formatCount, formatInr } from "@/lib/format";
import type { Analytics, CityTripCounts, CityTrips } from "@/lib/types";
import { cn } from "@/lib/utils";

import { BucketsChart, type BucketSeries } from "./buckets-chart";

export const TRIP_SERIES: BucketSeries[] = [
  { key: "completed", label: "Completed", color: "var(--chart-4)" },
  { key: "cancelled", label: "Cancelled", color: "var(--chart-5)" },
  { key: "missed", label: "Missed (no driver)", color: "var(--chart-1)" },
];

const COLUMNS: readonly { key: keyof CityTripCounts; label: string; isPart?: boolean }[] = [
  { key: "booked", label: "Booked" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "byRider", label: "by rider", isPart: true },
  { key: "byDriver", label: "by driver", isPart: true },
  { key: "missed", label: "Missed" },
  { key: "fares", label: "Fares" },
  { key: "activeRiders", label: "Active riders" },
  { key: "activeDrivers", label: "Active drivers" },
];

const nameOf = (c: CityTrips) => c.name ?? "Outside every city";

function Heads({ first }: { first: string }) {
  return (
    <TableHeader className="sticky top-0 z-10 bg-card">
      <TableRow className="bg-muted/40 hover:bg-muted/40">
        <TableHead className="pl-4">{first}</TableHead>
        {COLUMNS.map((c) => (
          <TableHead key={c.key} className={cn("text-right last:pr-4", c.isPart && "text-xs font-normal text-muted-foreground")}>
            {c.label}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

function Numbers({ of }: { of: CityTripCounts }) {
  return COLUMNS.map((c) => (
    <TableCell key={c.key} className={cn("text-right tabular-nums last:pr-4", c.isPart ? "text-xs text-muted-foreground" : "text-navy-700")}>
      {c.key === "fares" ? formatInr(of.fares) : formatCount(of[c.key])}
    </TableCell>
  ));
}

/** Every city's trips in the period, and the picked one's (?city, else the busiest) for each hour or day. */
export function CityTripsSection({ cities, period, unit, picked }: { cities: readonly CityTrips[]; period: Period; unit: Analytics["unit"]; picked?: string }) {
  if (cities.length === 0) {
    return (
      <Card>
        <EmptyState icon={MapPinIcon} title="No cities yet" className="py-8" />
      </Card>
    );
  }
  const city = cities.find((c) => cityKey(c) === picked) ?? cities[0];
  return (
    <>
      <Card className="gap-0 pb-0">
        <CardHeader className="pb-4">
          <CardTitle className="font-semibold">Cities</CardTitle>
          <CardDescription>Rides and parcels by where the pickup is; click a city to see it by the {unit}</CardDescription>
        </CardHeader>
        <div className="border-t">
          <Table>
            <Heads first="City" />
            <TableBody>
              {cities.map((c) => (
                <TableRow key={cityKey(c)} className={cn("relative", c === city && "bg-coral-50 hover:bg-coral-50")}>
                  <TableCell className="pl-4 font-medium text-navy-900">
                    {/* The link covers its whole row. */}
                    <Link
                      href={cityHref(period, cityKey(c))}
                      scroll={false}
                      aria-current={c === city || undefined}
                      className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                    >
                      {nameOf(c)}
                    </Link>
                  </TableCell>
                  <Numbers of={c} />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Card className="mt-4 gap-0 pb-0">
        <CardHeader className="pb-4">
          <CardTitle className="font-semibold">
            {nameOf(city)}, {unit === "hour" ? "hour by hour" : "day by day"}
          </CardTitle>
          <CardDescription>
            {periodText(period)} · {share(city.completed, city.booked)}% completed · {share(city.cancelled, city.booked)}% cancelled ·{" "}
            {share(city.missed, city.booked)}% missed (no driver)
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-4">
          {hasAny(city.buckets, ["completed", "cancelled", "missed"]) ? (
            <BucketsChart data={city.buckets} series={TRIP_SERIES} unit={unit} />
          ) : (
            <EmptyState icon={ChartColumnIcon} title="No finished trips in this time" className="h-56 py-0" />
          )}
        </CardContent>
        <div className="border-t [&>[data-slot=table-container]]:max-h-96 [&>[data-slot=table-container]]:overflow-y-auto">
          <Table>
            <Heads first={unit === "hour" ? "Hour" : "Day"} />
            <TableBody>
              {city.buckets.toReversed().map((b) => (
                <TableRow key={b.start}>
                  <TableCell className="pl-4 font-medium text-navy-900">{bucketLabel(b.start, unit)}</TableCell>
                  <Numbers of={b} />
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="sticky bottom-0 bg-muted">
              <TableRow>
                <TableCell className="pl-4 text-navy-900">Total</TableCell>
                <Numbers of={city} />
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </Card>
    </>
  );
}
