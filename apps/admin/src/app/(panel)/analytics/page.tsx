import {
  CarFrontIcon,
  ChartColumnIcon,
  ChevronRightIcon,
  IdCardIcon,
  InfoIcon,
  ReceiptIndianRupeeIcon,
  RouteIcon,
  UserPlusIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  biggestDrop,
  bucketLabel,
  changeText,
  comparedWith,
  driverSteps,
  growthText,
  hasAny,
  istDate,
  parsePeriod,
  periodText,
  riderSteps,
  share,
  type Step,
} from "@/lib/analytics";
import { adminApi } from "@/lib/api";
import { formatCount, formatInr } from "@/lib/format";
import { param } from "@/lib/paging";
import type { Analytics, AnalyticsBucket } from "@/lib/types";

import { BucketsChart, type BucketSeries } from "./buckets-chart";
import { PeriodFilter } from "./period-filter";

export const metadata: Metadata = { title: "Analytics" };

// Coral is the series to read, slate the quiet one next to it (as on Missed rides).
const RIDER_SERIES: BucketSeries[] = [{ key: "newRiders", label: "New riders", color: "var(--chart-1)" }];
const DRIVER_SERIES: BucketSeries[] = [{ key: "newDrivers", label: "New drivers", color: "var(--chart-1)" }];
const TRIP_SERIES: BucketSeries[] = [
  { key: "completed", label: "Completed", color: "var(--chart-4)" },
  { key: "cancelled", label: "Cancelled", color: "var(--chart-5)" },
  { key: "missed", label: "Missed (no driver)", color: "var(--chart-1)" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-6 mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{children}</h2>;
}

function Stat({ label, value, change, hint, icon: Icon }: { label: string; value: string; change?: string; hint?: string; icon: LucideIcon }) {
  return (
    <Card className="gap-2">
      <CardHeader className="flex items-center justify-between gap-2">
        <CardDescription className="font-medium">{label}</CardDescription>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-coral-50 text-coral-600">
          <Icon className="size-4" aria-hidden />
        </span>
      </CardHeader>
      <CardContent>
        <p className="font-heading text-2xl font-semibold text-navy-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
        {change && <p className="mt-0.5 text-xs text-muted-foreground">{change}</p>}
      </CardContent>
    </Card>
  );
}

function ChartCard({
  title,
  description,
  data,
  unit,
  series,
  empty,
  action,
}: {
  title: string;
  description: string;
  data: readonly AnalyticsBucket[];
  unit: Analytics["unit"];
  series: BucketSeries[];
  empty: string;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>
        {hasAny(data, series.map((s) => s.key)) ? (
          <BucketsChart data={data} series={series} unit={unit} />
        ) : (
          <EmptyState icon={ChartColumnIcon} title={empty} className="h-56 py-0" />
        )}
      </CardContent>
    </Card>
  );
}

/** How far new people got: each step's count and its share of everyone who signed in. */
function StepsCard({ title, description, steps, action }: { title: string; description: string; steps: readonly Step[]; action: React.ReactNode }) {
  const all = steps[0].count;
  const drop = biggestDrop(steps);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-semibold">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <CardAction>{action}</CardAction>
      </CardHeader>
      <CardContent>
        {all === 0 ? (
          <EmptyState icon={UserPlusIcon} title="Nobody new in this time" className="py-8" />
        ) : (
          <>
            <ol className="space-y-3">
              {steps.map((s) => (
                <li key={s.label}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-navy-900">{s.label}</span>
                    <span className="shrink-0 tabular-nums">
                      <span className="font-semibold text-navy-900">{formatCount(s.count)}</span>
                      <span className="ml-2 inline-block w-9 text-right text-xs text-muted-foreground">{share(s.count, all)}%</span>
                    </span>
                  </div>
                  <span className="mt-1 block h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
                    <span className="block h-full rounded-full bg-coral-600" style={{ width: `${share(s.count, all)}%` }} />
                  </span>
                </li>
              ))}
            </ol>
            {drop && (
              <p className="mt-4 text-xs text-muted-foreground">
                Biggest drop: <span className="font-medium text-navy-900">{formatCount(drop.lost)}</span> {drop.lost === 1 ? "person" : "people"} stopped before
                “{drop.label}”.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

const COLUMNS: readonly { label: string; value: (d: AnalyticsBucket) => string }[] = [
  { label: "New riders", value: (d) => formatCount(d.newRiders) },
  { label: "New drivers", value: (d) => formatCount(d.newDrivers) },
  { label: "Booked", value: (d) => formatCount(d.booked) },
  { label: "Completed", value: (d) => formatCount(d.completed) },
  { label: "Cancelled", value: (d) => formatCount(d.cancelled) },
  { label: "Missed", value: (d) => formatCount(d.missed) },
  { label: "Fares", value: (d) => formatInr(d.fares) },
  { label: "Active riders", value: (d) => formatCount(d.activeRiders) },
  { label: "Active drivers", value: (d) => formatCount(d.activeDrivers) },
];

export default async function AnalyticsPage({ searchParams }: PageProps<"/analytics">) {
  const sp = await searchParams;
  const now = new Date();
  const period = parsePeriod({ period: param(sp.period), from: param(sp.from), to: param(sp.to) }, now);
  const data = await adminApi.analytics({ from: period.from, to: period.to });
  const { users, trips, buckets, unit } = data;
  const against = comparedWith(period);
  const each = unit === "hour" ? "by the hour" : "a day";

  return (
    <>
      <PageHeader title="Analytics" description={`How many new people join the apps, how far they get, and trips. ${periodText(period)}, India time.`} />
      <PeriodFilter period={period} today={istDate(now)} />

      <SectionTitle>New users</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat
          label="New riders"
          value={formatCount(users.rider.new.now)}
          hint="First time in the rider app"
          change={changeText(users.rider.new, against)}
          icon={UserPlusIcon}
        />
        <Stat label="Rider app users" value={formatCount(users.rider.total)} hint={growthText(users.rider)} icon={UsersIcon} />
        <Stat
          label="New drivers"
          value={formatCount(users.driver.new.now)}
          hint="First time in the driver app"
          change={changeText(users.driver.new, against)}
          icon={UserPlusIcon}
        />
        <Stat label="Driver app users" value={formatCount(users.driver.total)} hint={growthText(users.driver)} icon={CarFrontIcon} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="New riders"
          description={`First time in the rider app, ${each}`}
          data={buckets}
          unit={unit}
          series={RIDER_SERIES}
          empty="No new riders in this time"
        />
        <ChartCard
          title="New drivers"
          description={`First time in the driver app, ${each}`}
          data={buckets}
          unit={unit}
          series={DRIVER_SERIES}
          empty="No new drivers in this time"
        />
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
        <InfoIcon className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>
          Users are everyone who has signed in to the app with their phone number, deleted accounts left out. The Riders and Drivers pages count only
          those who finished signing up.
        </span>
      </p>

      <SectionTitle>How far new people get</SectionTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <StepsCard
          title="New riders"
          description="First signed in to the rider app in this time"
          steps={riderSteps(data.riderSteps)}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/passengers?signup=unfinished">Unfinished sign-ups</Link>
            </Button>
          }
        />
        <StepsCard
          title="New drivers"
          description="First signed in to the driver app in this time"
          steps={driverSteps(data.driverSteps)}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/drivers/approvals">Approvals</Link>
            </Button>
          }
        />
      </div>

      <SectionTitle>Trips</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat
          label="Trips booked"
          value={formatCount(trips.booked.now)}
          hint={`${share(trips.completed.now, trips.booked.now)}% completed · ${share(trips.missed.now, trips.booked.now)}% missed`}
          change={changeText(trips.booked, against)}
          icon={RouteIcon}
        />
        <Stat
          label="Fares"
          value={formatInr(trips.fares.now)}
          hint="Completed trips · 100% to drivers"
          change={changeText(trips.fares, against, formatInr)}
          icon={ReceiptIndianRupeeIcon}
        />
        <Stat
          label="Active riders"
          value={formatCount(trips.activeRiders.now)}
          hint="Booked at least once"
          change={changeText(trips.activeRiders, against)}
          icon={UsersIcon}
        />
        <Stat
          label="Active drivers"
          value={formatCount(trips.activeDrivers.now)}
          hint="Completed at least one trip"
          change={changeText(trips.activeDrivers, against)}
          icon={IdCardIcon}
        />
      </div>
      <div className="mt-4">
        <ChartCard
          title="How trips ended"
          description={`Rides and parcels by the ${unit} they were booked; trips still running are left out`}
          data={buckets}
          unit={unit}
          series={TRIP_SERIES}
          empty="No finished trips in this time"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/trips/missed">Missed rides</Link>
            </Button>
          }
        />
      </div>

      <Card className="mt-6 gap-0 py-0">
        <details className="group/days">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold text-navy-900 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
            <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-open/days:rotate-90" aria-hidden />
            {unit === "hour" ? "Hour by hour" : "Day by day"}
            <span className="font-normal text-muted-foreground">every number as a table</span>
          </summary>
          <div className="border-t">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-4">{unit === "hour" ? "Hour" : "Day"}</TableHead>
                  {COLUMNS.map((c) => (
                    <TableHead key={c.label} className="text-right last:pr-4">
                      {c.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {buckets.toReversed().map((d) => (
                  <TableRow key={d.start}>
                    <TableCell className="pl-4 font-medium whitespace-nowrap text-navy-900">{bucketLabel(d.start, unit)}</TableCell>
                    {COLUMNS.map((c) => (
                      <TableCell key={c.label} className="text-right tabular-nums text-navy-700 last:pr-4">
                        {c.value(d)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </details>
      </Card>
    </>
  );
}
