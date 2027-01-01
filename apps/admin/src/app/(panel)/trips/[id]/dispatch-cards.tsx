import { HandIcon, MapPinnedIcon, PhoneIcon, RadarIcon, UserCheckIcon } from "lucide-react";
import Link from "next/link";

import { ListFilters } from "@/components/common/list-filters";
import { PlateBadge } from "@/components/common/status";
import { TonePill } from "@/components/common/tone-pill";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  NEARBY_STATE,
  dispatchBatches,
  dispatchFigures,
  dispatchHeadline,
  formatClock,
  foundLine,
  isSkip,
  leftOutLine,
  offerOutcome,
  pickupLine,
  repeatLine,
  sinceStart,
  tallyLine,
  type BatchOffer,
  type DispatchBatch,
} from "@/lib/dispatch";
import { formatAgo, formatPhone, vehicleLabel } from "@/lib/format";
import type { DispatchLog, NearbyDriver, PlannedDriver, TripStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

import { AssignDriverButton, UnassignDriverButton } from "./assign-driver-button";
import { OfferRideButton } from "./offer-ride-button";

/** "Who got this ride": the search batches in time order, each with what it found and how its offers ended. [log] null: it didn't load. */
export function DispatchLogCard({ log, status, className }: { log: DispatchLog | null; status: TripStatus; className?: string }) {
  const headline = log && dispatchHeadline(log, status);
  const batches = log ? dispatchBatches(log) : [];
  return (
    <Card id="dispatch" className={cn("scroll-mt-20", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-semibold">
          <RadarIcon className="size-4 text-coral-600" /> Who got this ride
        </CardTitle>
        <CardDescription>Each search for a driver and who it asked, oldest first. The radius is a straight line; km to the pickup are by road.</CardDescription>
        {headline && (
          <CardAction>
            <TonePill tone={headline.tone}>{headline.text}</TonePill>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {!log ? (
          <p className="text-sm text-muted-foreground">The dispatch log couldn&apos;t be loaded. Refresh to try again.</p>
        ) : batches.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {status === "SCHEDULED"
              ? "Nothing yet: the search for a driver starts at the trip's time."
              : "Nothing logged: this trip was booked before the dispatch log started, or never searched for a driver."}
          </p>
        ) : (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-4">
              {dispatchFigures(log).map((f) => (
                <div key={f.label} className="bg-card px-3 py-2.5">
                  <dt className="text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="mt-0.5 text-base font-semibold text-navy-900 tabular-nums">{f.value}</dd>
                  {f.note && <dd className="text-[11px] text-muted-foreground">{f.note}</dd>}
                </div>
              ))}
            </dl>
            <ol className="max-h-[36rem] space-y-3 overflow-y-auto pr-1">
              {batches.map((b) => (
                <BatchGroup key={b.search?.id ?? "early"} batch={b} number={b.search ? log.searches.indexOf(b.search) + 1 : null} log={log} />
              ))}
            </ol>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** One search batch: when, how far, what it found and who was left out, then the drivers it asked. */
function BatchGroup({ batch: { search, offers }, number, log }: { batch: DispatchBatch; number: number | null; log: DispatchLog }) {
  const since = search && sinceStart(log, search.at);
  const details = search ? [foundLine(search), leftOutLine(search), repeatLine(search)].filter((x) => x !== null) : [];
  return (
    <li className="overflow-hidden rounded-lg border">
      <div className="space-y-1 bg-muted/40 px-3 py-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium text-navy-900">
            {search ? `Batch ${number} · within ${Number(search.radiusKm.toFixed(1))} km` : "Before the first logged search"}
            {search && (
              <span className="text-xs font-normal text-muted-foreground tabular-nums">
                {formatClock(search.at)}
                {since && ` (${since})`}
              </span>
            )}
          </p>
          <span className="text-xs text-muted-foreground">{tallyLine(offers.map((o) => o.offer))}</span>
        </div>
        {details.map((line) => (
          <p key={line} className="text-xs text-muted-foreground">
            {line}
          </p>
        ))}
      </div>
      {offers.length > 0 && (
        <ul className="divide-y border-t">
          {offers.map((o) => (
            <OfferRow key={o.offer.id} item={o} />
          ))}
        </ul>
      )}
    </li>
  );
}

function OfferRow({ item: { offer: o, attempt, takenBy } }: { item: BatchOffer }) {
  const outcome = offerOutcome(o);
  const skipped = isSkip(o);
  const hint = takenBy ? `${takenBy} took it first` : outcome.hint;
  const details = [
    pickupLine(o),
    `${skipped ? "Skipped" : o.isAssigned ? "Assigned" : "Asked"} at ${formatClock(o.offeredAt)}`,
    attempt !== null && attempt > 1 && `Request ${attempt} to this driver`,
  ].filter(Boolean);
  return (
    <li className={cn("flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 px-3 py-2.5", skipped && "opacity-70", o.outcome === "ACCEPTED" && "bg-success-tint/40")}>
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <Link href={`/drivers/${o.driver.id}`} className={cn("font-medium hover:text-coral-600 hover:underline", skipped ? "text-navy-700" : "text-navy-900")}>
            {o.driver.name ?? "Driver"}
          </Link>
          <PlateBadge plate={o.driver.plate} />
          <span className="text-xs text-muted-foreground">{vehicleLabel(o.driver.vehicleKind)}</span>
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">{details.join(" · ")}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        {o.byAdmin && (
          <span className="inline-flex items-center gap-1 rounded-full bg-info-tint px-2 py-0.5 text-[11px] font-medium text-navy-700">
            <HandIcon className="size-3" aria-hidden /> {o.isAssigned ? "Assigned" : "Offered by hand"} by {o.byAdmin.name ?? "an admin"}
          </span>
        )}
      </div>
      <TonePill tone={outcome.tone}>{outcome.label}</TonePill>
    </li>
  );
}

/**
 * "Drivers near the pickup" on a searching (or scheduled) trip: nearest first, where each stands, a call link and, for
 * admins who may manage trips, "Offer this ride" for those who can take it now and "Assign" (agreed by phone, offline
 * drivers too). The search finds any other driver, however far or busy ([query]: what was searched). [planned]: the driver a trip booked for later is assigned to.
 */
export function NearbyDriversCard({
  tripId,
  drivers,
  query,
  isScheduled,
  planned,
  canManage,
}: {
  tripId: string;
  drivers: NearbyDriver[] | null;
  query: string;
  isScheduled: boolean;
  planned: PlannedDriver | null;
  canManage: boolean;
}) {
  return (
    <Card className="gap-0 py-0 lg:col-span-3">
      <CardHeader className="border-b py-4">
        <CardTitle className="flex items-center gap-2 font-semibold">
          <MapPinnedIcon className="size-4 text-coral-600" /> {query ? "Drivers found" : "Drivers near the pickup"}
          {drivers && drivers.length > 0 && <span className="text-sm font-normal text-muted-foreground">({drivers.length})</span>}
        </CardTitle>
        <CardDescription>
          {isScheduled
            ? "Booked for later. Call a driver and assign them: the trip goes straight to them when it starts. With nobody assigned, it looks for a driver by itself."
            : "This trip's vehicles within the widest search radius, nearest first. “Offer this ride” sends them the request now, like dispatch does; “Assign” gives them the trip after you agreed it by phone."}
        </CardDescription>
      </CardHeader>
      {planned && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-success-tint/40 px-4 py-3">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <UserCheckIcon className="size-4 text-success" aria-hidden />
            Assigned to
            <Link href={`/drivers/${planned.id}`} className="font-medium text-navy-900 hover:text-coral-600 hover:underline">
              {planned.user.name ?? "Driver"}
            </Link>
            <PlateBadge plate={planned.plate} />
            <span className="text-xs text-muted-foreground">{formatPhone(planned.user.phone)}</span>
          </p>
          {canManage && <UnassignDriverButton tripId={tripId} />}
        </div>
      )}
      <div className="border-b px-4 pt-4">
        <ListFilters searchPlaceholder="Any driver: name, phone or plate" />
      </div>
      {!drivers ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">The drivers couldn&apos;t be loaded. Refresh to try again.</p>
      ) : drivers.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground">
          {query ? `No driver matches “${query}”.` : "No driver of this trip's vehicles has been near the pickup in the last day. Search for any other driver above."}
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="pl-4">Driver</TableHead>
              <TableHead>Vehicle</TableHead>
              <TableHead className="text-right">Away</TableHead>
              <TableHead>Now</TableHead>
              <TableHead className="pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {drivers.map((d) => {
              const state = NEARBY_STATE[d.state];
              const note =
                d.assignReason && d.state !== "ON_TRIP"
                  ? d.assignReason
                  : d.state === "OFFLINE" && d.lastFixAt
                  ? seenAgo(d.lastFixAt)
                  : !d.canOffer && !isScheduled && (d.state === "FREE" || d.state === "DECLINED" || d.state === "EXCLUDED")
                    ? d.reason
                    : null;
              return (
                <TableRow key={d.id}>
                  <TableCell className="pl-4">
                    <Link href={`/drivers/${d.id}`} className="font-medium text-navy-900 hover:text-coral-600 hover:underline">
                      {d.name ?? "Driver"}
                    </Link>
                    <span className="mt-0.5 block text-xs whitespace-nowrap text-muted-foreground">{formatPhone(d.phone)}</span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <PlateBadge plate={d.plate} />
                    <span className="mt-0.5 block text-xs text-muted-foreground">{vehicleLabel(d.vehicleKind)}</span>
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">{d.distanceKm === null ? "–" : `${d.distanceKm.toFixed(1)} km`}</TableCell>
                  <TableCell className="max-w-64 whitespace-normal">
                    <TonePill tone={state.tone} title={d.reason ?? undefined}>
                      {state.label}
                    </TonePill>
                    {note && <span className="mt-1 block text-xs text-muted-foreground">{note}</span>}
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-2">
                      <Button asChild size="sm" variant="outline">
                        <a href={`tel:${d.phone}`} aria-label={`Call ${d.name ?? "the driver"}`}>
                          <PhoneIcon /> Call
                        </a>
                      </Button>
                      {canManage && d.canOffer && <OfferRideButton tripId={tripId} driverId={d.id} driverName={d.name ?? "Driver"} />}
                      {canManage && d.canAssign && d.id !== planned?.id && (
                        <AssignDriverButton
                          tripId={tripId}
                          driverId={d.id}
                          driverName={d.name ?? "Driver"}
                          isScheduled={isScheduled}
                          replaces={planned ? (planned.user.name ?? "the driver assigned now") : null}
                        />
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function seenAgo(at: string): string {
  const ago = formatAgo(at);
  return ago === "just now" ? "Seen just now" : `Seen ${ago} ago`;
}
