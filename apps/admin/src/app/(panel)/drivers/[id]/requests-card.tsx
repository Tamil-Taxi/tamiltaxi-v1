import { InboxIcon } from "lucide-react";
import Link from "next/link";

import { LinkTabs } from "@/components/common/link-tabs";
import { EmptyState } from "@/components/common/page";
import { Pager } from "@/components/common/pager";
import { TonePill } from "@/components/common/tone-pill";
import { TripRouteCell } from "@/components/common/trip-bits";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { offerOutcome, pickupLine } from "@/lib/dispatch";
import { REQUEST_PERIODS, REQUEST_TILES, acceptedLine, requestsHref, requestsQuery, tripResult } from "@/lib/driver-requests";
import { formatCount, formatDateTime, formatInr, humanize, shortId } from "@/lib/format";
import type { DriverRequests, RequestPeriod, RequestShow } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Every ride request the driver got: counts that filter the list, then the requests, newest first. [data] null: it didn't load. */
export function RequestsCard({ driverId, period, show, data }: { driverId: string; period: RequestPeriod; show: RequestShow; data: DriverRequests | null }) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b">
        <CardTitle className="font-semibold">Ride requests</CardTitle>
        <CardDescription>
          Every ride and delivery sent to this driver and what became of it. Kept since 11 Dec 2026; pick a figure to list only those.
        </CardDescription>
      </CardHeader>
      <div className="px-4 pt-4">
        <LinkTabs
          active={period}
          className="mb-3"
          tabs={REQUEST_PERIODS.map((p) => ({ value: p.value, label: p.label, href: requestsHref(driverId, p.value, show) }))}
        />
        {data && (
          <>
            <nav aria-label="Requests by result" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9">
              {REQUEST_TILES.map((t) => (
                <Link
                  key={t.show}
                  href={requestsHref(driverId, period, t.show)}
                  aria-current={t.show === show ? "true" : undefined}
                  className={cn(
                    "rounded-lg border px-3 py-2.5 transition-colors hover:border-coral-500/60",
                    t.show === show && "border-coral-600 bg-coral-50/60",
                  )}
                >
                  <span className="block text-xs font-medium text-navy-700">{t.label}</span>
                  <span className="block font-heading text-xl font-semibold text-navy-900 tabular-nums">{formatCount(data.counts[t.show])}</span>
                  <span className="block text-[11px] leading-tight text-muted-foreground">{t.hint}</span>
                </Link>
              ))}
            </nav>
            <p className="py-3 text-xs text-muted-foreground">{acceptedLine(data.counts)}</p>
          </>
        )}
      </div>
      {!data ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">The requests couldn&apos;t be loaded. Refresh to try again.</p>
      ) : data.items.length === 0 ? (
        <div className="border-t">
          <EmptyState icon={InboxIcon} title="Nothing here in this period" description="Try a longer period or another figure." />
        </div>
      ) : (
        <div className="border-t">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Asked</TableHead>
                <TableHead>Trip</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Answer</TableHead>
                <TableHead>What happened</TableHead>
                <TableHead className="pr-4 text-right">Fare</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((r) => {
                const answer = offerOutcome(r);
                const result = tripResult(r);
                return (
                  <TableRow key={r.id} className="relative">
                    <TableCell className="pl-4 whitespace-nowrap text-navy-700">
                      {formatDateTime(r.offeredAt)}
                      {r.isByHand && <span className="block text-xs text-muted-foreground">Offered by hand</span>}
                    </TableCell>
                    <TableCell>
                      <Link href={`/trips/${r.trip.id}#dispatch`} className="font-mono text-xs font-medium text-navy-900 after:absolute after:inset-0 hover:text-coral-600">
                        {shortId(r.trip.id)}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{humanize(r.trip.kind)}</span>
                    </TableCell>
                    <TableCell>
                      <TripRouteCell pickup={r.trip.pickupName} drop={r.trip.dropName} />
                    </TableCell>
                    <TableCell>
                      <TonePill tone={answer.tone}>{answer.label}</TonePill>
                      <span className="mt-0.5 block text-xs whitespace-nowrap text-muted-foreground">{pickupLine(r)}</span>
                    </TableCell>
                    <TableCell>
                      <TonePill tone={result.tone}>{result.label}</TonePill>
                      {result.note && <span className="mt-0.5 block text-xs text-muted-foreground">{result.note}</span>}
                    </TableCell>
                    <TableCell className="pr-4 text-right tabular-nums">{formatInr(r.trip.fareTotal)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <Pager path={`/drivers/${driverId}`} query={requestsQuery(period, show)} page={data.page} pageSize={data.pageSize} total={data.total} noun="requests" />
        </div>
      )}
    </Card>
  );
}
