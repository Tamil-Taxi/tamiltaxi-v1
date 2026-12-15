import {
  ChartColumnIcon,
  ChevronRightIcon,
  IdCardIcon,
  InfoIcon,
  LogInIcon,
  ReceiptIndianRupeeIcon,
  RouteIcon,
  UserPlusIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ListFilters } from "@/components/common/list-filters";
import { EmptyState, PageHeader } from "@/components/common/page";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  biggestDrop,
  canCompareSignIns,
  changeText,
  DAYS_FILTER,
  daysParam,
  driverSteps,
  hasAny,
  hasPartialSignIns,
  parseDays,
  riderSteps,
  share,
  type Step,
} from "@/lib/analytics";
import { adminApi } from "@/lib/api";
import { formatCount, formatDate, formatDayMonth, formatInr } from "@/lib/format";
import { param, withQuery } from "@/lib/paging";
import type { AnalyticsDay } from "@/lib/types";

import { DaysChart, type DaySeries } from "./days-chart";

export const metadata: Metadata = { title: "Analytics" };

// Coral is the series to read, slate the quiet one next to it (as on Missed rides).
const RIDER_SERIES: DaySeries[] = [
  { key: "riderReturning", label: "Signed in again", color: "var(--chart-4)" },
  { key: "riderFirst", label: "First time", color: "var(--chart-1)" },
];
const DRIVER_SERIES: DaySeries[] = [
  { key: "driverReturning", label: "Signed in again", color: "var(--chart-4)" },
  { key: "driverFirst", label: "First time", color: "var(--chart-1)" },
];
const TRIP_SERIES: DaySeries[] = [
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
  series,
  empty,
  action,
}: {
  title: string;
  description: string;
  data: readonly AnalyticsDay[];
  series: DaySeries[];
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
          <DaysChart data={data} series={series} />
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
          <EmptyState icon={UserPlusIcon} title="Nobody new in these days" className="py-8" />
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

const DAY_COLUMNS: readonly { label: string; value: (d: AnalyticsDay) => string }[] = [
  { label: "Rider sign-ins", value: (d) => formatCount(d.riderFirst + d.riderReturning) },
  { label: "New riders", value: (d) => formatCount(d.riderFirst) },
  { label: "Driver sign-ins", value: (d) => formatCount(d.driverFirst + d.driverReturning) },
  { label: "New drivers", value: (d) => formatCount(d.driverFirst) },
  { label: "Booked", value: (d) => formatCount(d.booked) },
  { label: "Completed", value: (d) => formatCount(d.completed) },
  { label: "Cancelled", value: (d) => formatCount(d.cancelled) },
  { label: "Missed", value: (d) => formatCount(d.missed) },
  { label: "Fares", value: (d) => formatInr(d.fares) },
  { label: "Active riders", value: (d) => formatCount(d.activeRiders) },
  { label: "Active drivers", value: (d) => formatCount(d.activeDrivers) },
];

export default async function AnalyticsPage({ searchParams }: PageProps<"/analytics">) {
  const days = parseDays(param((await searchParams).days));
  const data = await adminApi.analytics(days);
  const { signIns, trips, daily } = data;
  const isComparable = canCompareSignIns(data);
  const people = (n: number) => `${formatCount(n)} different ${n === 1 ? "person" : "people"}`;
  const signInsLink = (app?: string) => withQuery("/analytics/sign-ins", { app, days: daysParam(days) });

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`Who signs in, how far new people get, and trips: the last ${days} days, today included (India time).`}
      />
      <ListFilters filters={[DAYS_FILTER]} />

      <SectionTitle>Sign-ins</SectionTitle>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat
          label="Rider sign-ins"
          value={formatCount(signIns.rider.total.now)}
          hint={people(signIns.rider.people)}
          change={isComparable ? changeText(signIns.rider.total, days) : undefined}
          icon={LogInIcon}
        />
        <Stat
          label="New riders"
          value={formatCount(signIns.rider.first.now)}
          hint="First time in the rider app"
          change={changeText(signIns.rider.first, days)}
          icon={UserPlusIcon}
        />
        <Stat
          label="Driver sign-ins"
          value={formatCount(signIns.driver.total.now)}
          hint={people(signIns.driver.people)}
          change={isComparable ? changeText(signIns.driver.total, days) : undefined}
          icon={LogInIcon}
        />
        <Stat
          label="New drivers"
          value={formatCount(signIns.driver.first.now)}
          hint="First time in the driver app"
          change={changeText(signIns.driver.first, days)}
          icon={UserPlusIcon}
        />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Rider app"
          description="Sign-ins a day"
          data={daily}
          series={RIDER_SERIES}
          empty="No rider sign-ins in these days"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href={signInsLink()}>See who</Link>
            </Button>
          }
        />
        <ChartCard
          title="Driver app"
          description="Sign-ins a day"
          data={daily}
          series={DRIVER_SERIES}
          empty="No driver sign-ins in these days"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href={signInsLink("driver")}>See who</Link>
            </Button>
          }
        />
      </div>
      <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground">
        <InfoIcon className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>
          A sign-in lasts a year on a phone, so this shows new installs and people signing in again, not who opened the app.
          {hasPartialSignIns(data) &&
            (data.signInsCompleteFrom
              ? ` Every sign-in is counted from ${formatDate(data.signInsCompleteFrom)}; before that, only each person's first and latest.`
              : " Until now only each person's first and latest sign-in were kept; every new one is counted.")}
        </span>
      </p>

      <SectionTitle>How far new people get</SectionTitle>
      <div className="grid gap-4 lg:grid-cols-2">
        <StepsCard
          title="New riders"
          description="First signed in to the rider app in these days"
          steps={riderSteps(data.riderSteps)}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/passengers?signup=unfinished">Unfinished sign-ups</Link>
            </Button>
          }
        />
        <StepsCard
          title="New drivers"
          description="First signed in to the driver app in these days"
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
          change={changeText(trips.booked, days)}
          icon={RouteIcon}
        />
        <Stat
          label="Fares"
          value={formatInr(trips.fares.now)}
          hint="Completed trips · 100% to drivers"
          change={changeText(trips.fares, days, formatInr)}
          icon={ReceiptIndianRupeeIcon}
        />
        <Stat
          label="Active riders"
          value={formatCount(trips.activeRiders.now)}
          hint="Booked at least once"
          change={changeText(trips.activeRiders, days)}
          icon={UsersIcon}
        />
        <Stat
          label="Active drivers"
          value={formatCount(trips.activeDrivers.now)}
          hint="Completed at least one trip"
          change={changeText(trips.activeDrivers, days)}
          icon={IdCardIcon}
        />
      </div>
      <div className="mt-4">
        <ChartCard
          title="How trips ended"
          description="Rides and parcels by the day they were booked; trips still running are left out"
          data={daily}
          series={TRIP_SERIES}
          empty="No finished trips in these days"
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
            Day by day
            <span className="font-normal text-muted-foreground">every number as a table</span>
          </summary>
          <div className="border-t">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-4">Day</TableHead>
                  {DAY_COLUMNS.map((c) => (
                    <TableHead key={c.label} className="text-right last:pr-4">
                      {c.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {daily.toReversed().map((d) => (
                  <TableRow key={d.date}>
                    <TableCell className="pl-4 font-medium whitespace-nowrap text-navy-900">{formatDayMonth(d.date)}</TableCell>
                    {DAY_COLUMNS.map((c) => (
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
