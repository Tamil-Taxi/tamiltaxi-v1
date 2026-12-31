import { ClockIcon, EyeIcon, FileTextIcon, PiggyBankIcon, RouteIcon, ScanFaceIcon, StarIcon, WalletIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApprovalChecks, missingChecks } from "@/components/common/approval-checks";
import { FileViewer } from "@/components/common/file-viewer";
import { LinkTabs } from "@/components/common/link-tabs";
import { PhotoTile } from "@/components/common/photo-tile";
import { EmptyState, PageHeader } from "@/components/common/page";
import { ExpiryNote, KycProgress, OnlineDot, PlateBadge, StatusBadge } from "@/components/common/status";
import { TripRouteCell } from "@/components/common/trip-bits";
import { PageTabs } from "@/components/layout/page-tabs";
import { DocumentReviewer } from "@/components/people/document-reviewer";
import { LastLocationCard } from "@/components/people/last-location";
import { EditDetailsButton, PersonMenu, type DriverFields } from "@/components/people/person-menu";
import { PersonRecord } from "@/components/people/person-record";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { can } from "@/lib/access";
import { getAccess } from "@/lib/access-server";
import { adminApi, docFileHref } from "@/lib/api";
import {
  birthDateLabel,
  displayName,
  docLabel,
  formatCount,
  formatDate,
  formatDateTime,
  formatInr,
  formatPhone,
  fuelLabel,
  genderLabel,
  humanize,
  initials,
  kycProgress,
  shortId,
  vehicleArt,
  vehicleLabel,
  vehicleName,
} from "@/lib/format";
import { DEFAULT_REQUEST_PERIOD, REQUEST_PERIODS, REQUEST_TILES } from "@/lib/driver-requests";
import { param, parsePage } from "@/lib/paging";
import {
  GOODS_TRUCKS,
  KYC_DOC_TYPES,
  REQUIRED_DOC_TYPES,
  type DriverDetail,
  type DriverEarnings,
  type DriverOfferStats,
  type EarningsPeriod,
  type GoodsTruck,
  type KycDocument,
} from "@/lib/types";
import { cn } from "@/lib/utils";

import { LiftBlockButton } from "./block-actions";
import { DocumentActions, DriverStatusActions, PhotoReviewActions } from "./driver-actions";
import { EarningsChart } from "./earnings-chart";
import { RequestsCard } from "./requests-card";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "trips", label: "Trips" },
  { value: "documents", label: "Documents" },
  { value: "earnings", label: "Earnings" },
  { value: "activity", label: "Activity" },
] as const;
type Tab = (typeof TABS)[number]["value"];

const PERIODS: readonly { value: EarningsPeriod; label: string; bars: string }[] = [
  { value: "today", label: "Today", bars: "Earned every 2 hours today" },
  { value: "week", label: "Last 7 days", bars: "Earned each day" },
  { value: "month", label: "Last 4 weeks", bars: "Earned each week (W4 is this week)" },
];

const notGiven = <span className="font-normal text-muted-foreground">Not given yet</span>;

export async function generateMetadata({ params, searchParams }: PageProps<"/drivers/[id]">): Promise<Metadata> {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab = TABS.find((t) => t.value === param(sp.tab));
  return { title: tab && tab.value !== "overview" ? `${tab.label} · Driver ${shortId(id)}` : `Driver ${shortId(id)}` };
}

/**
 * One driver, in tabs (13 Dec 2026): Overview (Driver and Vehicle cards, each with Edit, and performance), Trips,
 * Documents (KYC, identity check, profile photo), Earnings (as the driver app shows them) and Activity (notes and
 * history). The tab lives in the URL (`?tab=`), and only the open tab's extra data loads.
 */
export default async function DriverPage({ params, searchParams }: PageProps<"/drivers/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab: Tab = TABS.find((t) => t.value === param(sp.tab))?.value ?? "overview";
  const period: EarningsPeriod = PERIODS.find((p) => p.value === param(sp.period))?.value ?? "today";
  const requestPeriod = REQUEST_PERIODS.find((p) => p.value === param(sp.period))?.value ?? DEFAULT_REQUEST_PERIOD;
  const show = REQUEST_TILES.find((t) => t.show === param(sp.show))?.show ?? "all";
  // The offer record, requests and earnings are extra: the page still renders without them.
  const [d, me, cities, offers, requests, earnings] = await Promise.all([
    adminApi.driver(id),
    getAccess(),
    adminApi.cities().catch(() => []),
    tab === "overview" ? adminApi.driverOfferStats(id).catch(() => null) : null,
    tab === "trips" ? adminApi.driverRequests(id, { period: requestPeriod, show, page: parsePage(sp.page) }).catch(() => null) : null,
    tab === "earnings" ? adminApi.driverEarnings(id, period).catch(() => null) : null,
  ]);
  const name = displayName(d.user);
  const docs = documentsOf(d);
  const cityName = d.cityId ? (cities.find((c) => c.id === d.cityId)?.name ?? "–") : "No city yet";
  const v = d.vehicle ?? null;
  const kind = v?.kind ?? d.vehicleKind;
  const waiting = docs.filter((doc) => doc.status === "UNDER_REVIEW").length + (d.pendingPhotoFile ? 1 : 0);
  const tabHref = (t: Tab) => (t === "overview" ? `/drivers/${d.id}` : `/drivers/${d.id}?tab=${t}`);
  const driverFields: DriverFields = {
    id: d.id,
    isOnline: d.isOnline,
    vehicleKind: d.vehicleKind,
    workType: d.workType,
    vehicleModel: v?.model ?? d.vehicleModel,
    vehicleMake: v?.make ?? null,
    vehicleYear: v?.year ?? null,
    vehicleFuel: v?.fuel ?? null,
    vehicleColor: d.vehicleColor,
    plate: d.plate,
    upiId: d.upiId,
    gender: d.user.gender,
    dateOfBirth: d.user.dateOfBirth ?? null,
    cityId: d.cityId ?? null,
    cities: cities.map((c) => ({ id: c.id, name: c.name })),
  };
  const edit = d.user.deletedAt
    ? null
    : { userId: d.user.id, name, email: d.user.email, personName: d.user.name, driver: driverFields };

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
        <Link href="/drivers" className="hover:text-foreground">
          Drivers
        </Link>
        <span aria-hidden>›</span>
        <span className="truncate text-navy-900">{name}</span>
      </nav>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <Avatar className="size-12">
              {d.photoFile && <AvatarImage src={docFileHref(d.photoFile)} alt={`Photo of ${name}`} className="object-cover" />}
              <AvatarFallback className="bg-ink text-base font-semibold text-white">{initials(d.user.name)}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="truncate">{name}</span>
                <StatusBadge status={d.status} />
                <OnlineDot isOnline={d.isOnline} withLabel />
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-1.5 font-sans text-sm font-normal text-muted-foreground">
                <span>{vehicleLabel(kind)}</span>·<span>{cityName}</span>·<span>joined {formatDate(d.createdAt)}</span>·
                <span className="inline-flex items-center gap-1">
                  <StarIcon className="size-3.5 fill-warning text-warning" aria-hidden /> {d.rating.toFixed(1)}
                </span>
                ·
                <span>
                  {formatCount(d.ridesCount)} {d.ridesCount === 1 ? "ride" : "rides"}
                </span>
              </span>
            </span>
          </span>
        }
        actions={
          d.user.deletedAt ? undefined : (
            <>
              <DriverStatusActions driverId={d.id} status={d.status} name={name} missing={d.checklist ? missingChecks(d.checklist) : undefined} />
              <PersonMenu
                userId={d.user.id}
                name={name}
                email={d.user.email}
                personName={d.user.name}
                isBlocked={!!d.user.isBlocked}
                canDelete={can(me, "accounts.delete")}
                driver={driverFields}
              />
            </>
          )
        }
      />

      {d.user.deletedAt && (
        <p className="mb-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          Account deleted {formatDateTime(d.user.deletedAt)}: documents, photos and personal details are wiped; trips stay for
          the records.
        </p>
      )}

      {d.user.isBlocked && !d.user.deletedAt && (
        <p className="mb-4 rounded-lg bg-error-tint px-4 py-3 text-sm text-error">
          Account blocked{d.user.blockedReason ? `: ${d.user.blockedReason}` : ""}. The driver can&apos;t sign in or go online.
        </p>
      )}

      {d.checklist && (d.status === "PENDING" || d.status === "REJECTED") && (
        <Card className="mb-4 gap-2 border-coral-500/30 bg-coral-50/40 py-4">
          <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium text-navy-900">
                {d.status === "REJECTED"
                  ? "Rejected: waiting for the driver to fix and re-upload"
                  : d.checklist.isReady
                    ? "Ready to approve: every check is done"
                    : `Not ready yet: ${missingChecks(d.checklist)}`}
              </p>
              <ApprovalChecks checklist={d.checklist} />
            </div>
            <Link href="/drivers/approvals" className="text-sm text-coral-600 hover:underline">
              Open Approvals
            </Link>
          </CardContent>
        </Card>
      )}

      <PageTabs
        label="Driver"
        active={tabHref(tab)}
        tabs={TABS.map((t) => ({
          href: tabHref(t.value),
          label: t.label,
          badge:
            t.value === "documents" && waiting > 0 ? (
              <span className="rounded-full bg-coral-600 px-1.5 text-[11px] leading-4 font-semibold text-white tabular-nums" title="Waiting for review">
                {waiting}
              </span>
            ) : undefined,
        }))}
      />

      {tab === "overview" && <OverviewTab d={d} name={name} cityName={cityName} docs={docs} offers={offers} edit={edit} />}
      {tab === "trips" && (
        <div className="space-y-4">
          <RequestsCard driverId={d.id} period={requestPeriod} show={show} data={requests} />
          <TripsTab d={d} />
        </div>
      )}
      {tab === "documents" && <DocumentsTab d={d} name={name} docs={docs} />}
      {tab === "earnings" && <EarningsTab driverId={d.id} period={period} earnings={earnings} />}
      {tab === "activity" && (
        <Suspense fallback={<Skeleton className="h-48 w-full rounded-xl" />}>
          <PersonRecord userId={d.user.id} driverId={d.id} className="mt-0" />
        </Suspense>
      )}
    </>
  );
}

/** RC and insurance always (even before the API has a row); the licence and Aadhaar once uploaded (checked by hand). */
function documentsOf(d: DriverDetail): KycDocument[] {
  return [
    ...REQUIRED_DOC_TYPES.map(
      (type) =>
        d.documents.find((doc) => doc.type === type) ?? {
          id: type,
          driverId: d.id,
          type,
          status: "NOT_UPLOADED" as const,
          rejectReason: null,
          fileUrl: null,
          updatedAt: d.createdAt,
        },
    ),
    ...d.documents.filter((doc) => KYC_DOC_TYPES.includes(doc.type) && !REQUIRED_DOC_TYPES.includes(doc.type)),
  ];
}

type EditProps = Omit<React.ComponentProps<typeof EditDetailsButton>, "part"> | null;

function OverviewTab({
  d,
  name,
  cityName,
  docs,
  offers,
  edit,
}: {
  d: DriverDetail;
  name: string;
  cityName: string;
  docs: KycDocument[];
  offers: DriverOfferStats | null;
  edit: EditProps;
}) {
  // The vehicle record (API from 13 Dec 2026); older APIs and load-test seeds: the copy on the driver row.
  const v = d.vehicle ?? null;
  const vehicle = {
    kind: v?.kind ?? d.vehicleKind,
    name: v ? vehicleName(v.make, v.model) : d.vehicleModel,
    year: v?.year ?? null,
    fuel: v?.fuel ?? null,
    color: v?.color ?? d.vehicleColor,
    plate: v?.plate ?? d.plate,
  };
  const pastVehicles = d.pastVehicles ?? [];
  const kyc = kycProgress(d.documents, d.user.identityStatus ?? "NOT_STARTED");
  const rate = d.cancelRate;
  const blocks = d.blocks ?? [];
  const pausedUntil = rate?.blockedUntil ?? null;

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-semibold">Driver</CardTitle>
            {edit && (
              <CardAction>
                <EditDetailsButton part="driver" {...edit} />
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <dl className="divide-y">
              <Row label="Phone">{formatPhone(d.user.phone)}</Row>
              {d.user.email && <Row label="Email">{d.user.email}</Row>}
              <Row label="Gender">{d.user.gender ? genderLabel(d.user.gender) : notGiven}</Row>
              <Row label="Date of birth">{d.user.dateOfBirth ? birthDateLabel(d.user.dateOfBirth) : notGiven}</Row>
              <Row label="Works on">{d.workType === "RIDES" ? "Rides" : "Deliveries"}</Row>
              <Row label="City">{cityName}</Row>
              <Row label="UPI ID">
                <span className="font-mono text-[13px] break-all">{d.upiId}</span>
              </Row>
              <Row label="Licence and Aadhaar">
                <StatusBadge status={d.user.identityStatus ?? "NOT_STARTED"} />
              </Row>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-semibold">Vehicle</CardTitle>
            {edit && (
              <CardAction>
                <EditDetailsButton part="vehicle" {...edit} />
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 pb-4">
              <span className="flex h-20 w-28 shrink-0 items-center justify-center rounded-xl bg-muted/60">
                {/* eslint-disable-next-line @next/next/no-img-element -- a 17 KB static picture of the vehicle type */}
                <img src={vehicleArt(vehicle.kind)} alt="" className="h-16 w-24 object-contain" />
              </span>
              <div className="min-w-0">
                <PlateBadge plate={vehicle.plate} className="text-sm" />
                <p className="mt-1.5 font-heading text-base font-semibold text-navy-900">{vehicle.name}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <VehicleChip>{vehicleLabel(vehicle.kind)}</VehicleChip>
                  <VehicleChip isMissing={!vehicle.year}>{vehicle.year ?? "Year not given"}</VehicleChip>
                  <VehicleChip isMissing={!vehicle.fuel}>{vehicle.fuel ? fuelLabel(vehicle.fuel) : "Fuel not given"}</VehicleChip>
                  {vehicle.color && <VehicleChip>{vehicle.color}</VehicleChip>}
                </div>
              </div>
            </div>
            <dl className="divide-y border-t">
              {docs
                .filter((doc) => doc.type === "VEHICLE_RC" || doc.type === "INSURANCE")
                .map((doc) => (
                  <Row key={doc.type} label={doc.type === "VEHICLE_RC" ? "RC" : "Insurance"}>
                    <span className="inline-flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                      <StatusBadge status={doc.status} />
                      {doc.status === "VERIFIED" && <ExpiryNote expiresOn={doc.expiresOn} />}
                    </span>
                  </Row>
                ))}
              <Row label="Owner">
                {!v?.ownerId ? (
                  <span className="font-normal text-muted-foreground">Not on record</span>
                ) : v.ownerId === d.id ? (
                  name
                ) : (
                  <Link href={`/drivers/${v.ownerId}`} className="text-coral-600 hover:underline">
                    Another driver
                  </Link>
                )}
              </Row>
              {GOODS_TRUCKS.includes(vehicle.kind as GoodsTruck) && (
                <Row label="Packers & Movers">
                  {d.bookingPrefs?.shifting
                    ? `Takes moves · brings ${d.bookingPrefs.helpers ?? 2} helper${(d.bookingPrefs.helpers ?? 2) === 1 ? "" : "s"}`
                    : "Not taking moves"}
                </Row>
              )}
              {pastVehicles.length > 0 && (
                <div className="py-2.5 text-sm">
                  <dt className="text-muted-foreground">Drove before</dt>
                  <dd>
                    <ul className="mt-1.5 space-y-1.5">
                      {pastVehicles.map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Link href={`/drivers/vehicles?q=${encodeURIComponent(p.plate)}`} className="hover:opacity-80">
                            <PlateBadge plate={p.plate} />
                          </Link>
                          <span className="text-navy-900">{vehicleName(p.make, p.model)}</span>
                          <span className="text-xs text-muted-foreground">
                            · {vehicleLabel(p.kind)} · added {formatDate(p.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="font-semibold">Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Rating">
              <span className="inline-flex items-center gap-1">
                <StarIcon className="size-4 fill-warning text-warning" aria-hidden /> {d.rating.toFixed(1)}
              </span>
            </Stat>
            <Stat label="Trips completed">{formatCount(d.ridesCount)}</Stat>
            <Stat label="KYC">
              <KycProgress verified={kyc.verified} total={kyc.total} />
            </Stat>
            <Stat
              label="Cancelled (7 days)"
              note={rate ? `${rate.cancelled} of ${rate.assigned} rides${rate.assigned < rate.minTrips ? ` · judged from ${rate.minTrips}` : ""}` : undefined}
            >
              {rate ? (
                <span className={cn(rate.level === "BLOCK" ? "text-error" : rate.level === "NUDGE" && "text-warning-text")}>
                  {Math.round(rate.rate * 100)}%
                </span>
              ) : (
                "–"
              )}
            </Stat>
            <Stat
              label="Offers (7 days)"
              note={
                offers
                  ? `${offers.offered} offered · ${offers.accepted} accepted · ${offers.declined} declined · ${offers.ignored} ignored · ${offers.cancelled} cancelled after accepting${offers.isRanked ? "" : ` · ranked from ${offers.minOffers} offers`}`
                  : undefined
              }
            >
              {offers ? (offers.acceptRate === null ? "–" : `${Math.round(offers.acceptRate * 100)}% accepted`) : "–"}
            </Stat>
          </dl>
        </CardContent>
      </Card>

      {d.lastLocation !== undefined && (
        <LastLocationCard location={d.lastLocation} kind="driver" className="mt-4" mapClassName="flex-none h-64" />
      )}

      {(pausedUntil || blocks.length > 0) && (
        <Card className="mt-4 gap-0">
          <CardHeader className="border-b">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              <span>Pauses</span>
              {pausedUntil && <LiftBlockButton driverId={d.id} />}
            </CardTitle>
            <CardDescription>
              {pausedUntil
                ? `Paused until ${formatDateTime(pausedUntil)}: can't go online, skipped by dispatch.`
                : "Paused for too many cancellations (driver's fault ÷ assigned trips, 7 days)."}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ul className="space-y-2">
              {blocks.map((b) => (
                <li key={b.id} className="rounded-lg border px-3 py-2 text-sm">
                  <span className="font-medium text-navy-900">
                    {formatDateTime(b.fromAt)} → {formatDateTime(b.untilAt)}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {humanize(b.reason)}
                    {b.details?.assigned ? ` · ${b.details.cancelled} of ${b.details.assigned} rides cancelled` : ""}
                    {b.liftedAt ? ` · lifted by an admin ${formatDateTime(b.liftedAt)}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}

function TripsTab({ d }: { d: DriverDetail }) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b">
        <CardTitle className="font-semibold">Recent trips</CardTitle>
        <CardDescription>Last 20 rides and deliveries. Earnings has every paid trip of a day, week or 4 weeks.</CardDescription>
      </CardHeader>
      {d.trips.length === 0 ? (
        <EmptyState icon={RouteIcon} title="No trips yet" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Trip</TableHead>
              <TableHead>When</TableHead>
              <TableHead>Route</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-4 text-right">Fare</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.trips.map((t) => (
              <TableRow key={t.id} className="relative">
                <TableCell className="pl-4">
                  <Link href={`/trips/${t.id}`} className="font-mono text-xs font-medium text-navy-900 after:absolute after:inset-0 hover:text-coral-600">
                    {shortId(t.id)}
                  </Link>
                  <span className="block text-xs text-muted-foreground">{humanize(t.kind)}</span>
                </TableCell>
                <TableCell className="text-navy-700">{formatDateTime(t.createdAt)}</TableCell>
                <TableCell>
                  <TripRouteCell pickup={t.pickupName} drop={t.dropName} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={t.status} />
                </TableCell>
                <TableCell className="pr-4 text-right tabular-nums">{formatInr(t.fareTotal)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

function DocumentsTab({ d, name, docs }: { d: DriverDetail; name: string; docs: KycDocument[] }) {
  const kyc = kycProgress(d.documents, d.user.identityStatus ?? "NOT_STARTED");
  return (
    <div className="space-y-4">
      <Card className="gap-0 pb-0">
        <CardHeader className="border-b">
          <CardTitle className="font-semibold">KYC documents</CardTitle>
          <CardDescription>
            {kyc.verified} of {kyc.total} verified (identity check included). RC and insurance verified plus the identity
            check (the licence and Aadhaar verified and the profile photo approved) approves the driver;
            any rejection marks the driver rejected. The driver is told only about a rejection, or once all is approved.
          </CardDescription>
          <CardAction>
            <DocumentReviewer
              driver={{
                id: d.id,
                name,
                phone: d.user.phone,
                vehicle: `${vehicleLabel(d.vehicleKind)} · ${d.vehicleModel}`,
                plate: d.plate,
                photoFile: d.photoFile ?? null,
                pendingPhotoFile: d.pendingPhotoFile ?? null,
              }}
              docs={docs}
              label="Review documents"
            />
          </CardAction>
        </CardHeader>
        <ul className="divide-y">
          {docs.map((doc) => (
            <li key={doc.type} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-navy-700">
                  <FileTextIcon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-navy-900">
                    {docLabel(doc.type)} <StatusBadge status={doc.status} />
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Updated {formatDateTime(doc.updatedAt)}
                    {doc.fileUrl && (
                      <>
                        {" · "}
                        <FileViewer
                          file={doc.fileUrl}
                          label={docLabel(doc.type)}
                          className="inline-flex items-center gap-0.5 text-coral-600 hover:underline"
                        >
                          View file <EyeIcon className="size-3" />
                        </FileViewer>
                      </>
                    )}
                  </p>
                  {doc.status === "REJECTED" && doc.rejectReason && <p className="mt-1 text-xs text-error">Reason: {doc.rejectReason}</p>}
                  {doc.status === "VERIFIED" && <ExpiryNote expiresOn={doc.expiresOn} className="mt-1" />}
                </div>
              </div>
              <DocumentActions driverId={d.id} type={doc.type} label={docLabel(doc.type)} status={doc.status} expiresOn={doc.expiresOn} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="gap-0">
        <CardHeader className="border-b">
          <CardTitle className="flex items-center gap-2 font-semibold">
            <ScanFaceIcon className="size-4 text-navy-700" aria-hidden /> Identity check
            <StatusBadge status={d.user.identityStatus ?? "NOT_STARTED"} />
          </CardTitle>
          <CardDescription>
            By hand: you verify the driving licence and Aadhaar (KYC documents above) and approve the profile photo as the
            face that matches them.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <p className="text-sm text-muted-foreground">
            {d.identityRequired === false
              ? "Not asked: the driver's app is older than 0.1.2 and can't upload the licence and Aadhaar, so RC and insurance approve them."
              : "Asked of this driver: their app uploads the licence and Aadhaar."}
          </p>
        </CardContent>
      </Card>

      <Card className="gap-0">
        <CardHeader className="border-b">
          <CardTitle className="font-semibold">Profile photo</CardTitle>
          <CardDescription>
            Riders see the approved photo. The driver takes it in the app and you approve each new one; it is also the
            face for the identity check (compare it with the licence and Aadhaar).
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-start gap-6">
            <PhotoTile label="Shown to riders" file={d.photoFile} note={d.photoUpdatedAt ? `Since ${formatDateTime(d.photoUpdatedAt)}` : "None yet"} />
            {d.pendingPhotoFile && (
              <div className="flex flex-col gap-3">
                <PhotoTile label="Waiting for review" file={d.pendingPhotoFile} note={d.photoFile ? "Replaces the current photo" : "First photo"} />
                <PhotoReviewActions driverId={d.id} />
              </div>
            )}
          </div>
          {d.photoRejectReason && !d.pendingPhotoFile && <p className="mt-3 text-xs text-error">Last photo rejected: {d.photoRejectReason}</p>}
        </CardContent>
      </Card>
    </div>
  );
}

function EarningsTab({ driverId, period, earnings }: { driverId: string; period: EarningsPeriod; earnings: DriverEarnings | null }) {
  const p = PERIODS.find((x) => x.value === period) ?? PERIODS[0];
  return (
    <>
      <LinkTabs
        active={period}
        tabs={PERIODS.map((x) => ({
          value: x.value,
          label: x.label,
          href: `/drivers/${driverId}?tab=earnings${x.value === "today" ? "" : `&period=${x.value}`}`,
        }))}
      />
      {!earnings ? (
        <Card>
          <EmptyState icon={WalletIcon} title="Earnings need a newer API" description="Deploy the API from 13 Dec 2026 to see what this driver earned." />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <EarningsStat label="Earned" value={formatInr(earnings.total)} hint="Drivers keep 100%" icon={WalletIcon} />
            <EarningsStat label="Trips" value={formatCount(earnings.rides)} hint="Booked and meter trips" icon={RouteIcon} />
            <EarningsStat label="Online" value={`${earnings.onlineHours} h`} hint="Time with Go online on" icon={ClockIcon} />
            <EarningsStat label="Commission saved" value={formatInr(earnings.commissionSaved)} hint="What a 30% commission would take" icon={PiggyBankIcon} />
          </div>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="font-semibold">{p.bars}</CardTitle>
            </CardHeader>
            <CardContent>
              <EarningsChart bars={earnings.bars} />
            </CardContent>
          </Card>

          <Card className="mt-4 gap-0 pb-0">
            <CardHeader className="border-b">
              <CardTitle className="font-semibold">Paid trips</CardTitle>
              <CardDescription>Newest first. Meter trips are passengers picked up off the app.</CardDescription>
            </CardHeader>
            {earnings.trips.length === 0 ? (
              <EmptyState icon={WalletIcon} title="No paid trips in this period" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Ended</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Rider</TableHead>
                    <TableHead>Paid by</TableHead>
                    <TableHead className="pr-4 text-right">Fare</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {earnings.trips.map((t) => (
                    <TableRow key={t.id} className="relative">
                      <TableCell className="pl-4 whitespace-nowrap text-navy-700">
                        {t.isMeter ? (
                          formatDateTime(t.at)
                        ) : (
                          <Link href={`/trips/${t.id}`} className="after:absolute after:inset-0 hover:text-coral-600">
                            {formatDateTime(t.at)}
                          </Link>
                        )}
                        <span className="block text-xs text-muted-foreground">
                          {t.isMeter ? "Meter" : t.isDelivery ? "Parcel" : "Ride"} · {t.distanceKm.toFixed(1)} km · {t.durationMin} min
                        </span>
                      </TableCell>
                      <TableCell>
                        <TripRouteCell pickup={t.from} drop={t.isMeter ? "Off the app, no drop" : t.to} />
                      </TableCell>
                      <TableCell className="text-navy-700">{t.isMeter ? "–" : t.passengerName}</TableCell>
                      <TableCell className="text-navy-700">{humanize(t.paymentMode)}</TableCell>
                      <TableCell className="pr-4 text-right font-medium text-navy-900 tabular-nums">{formatInr(t.fare)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </>
      )}
    </>
  );
}

/** A label-and-value line of the Driver and Vehicle cards. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-navy-900">{children}</dd>
    </div>
  );
}

/** One figure of the Performance card, with an optional line under it. */
function Stat({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="font-heading text-xl font-semibold text-navy-900 tabular-nums">{children}</dd>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

/** A figure of the Earnings tab, in the Dashboard's tile style. */
function EarningsStat({ label, value, hint, icon: Icon }: { label: string; value: string; hint: string; icon: LucideIcon }) {
  return (
    <Card className="gap-2">
      <CardHeader className="flex items-center justify-between gap-2">
        <CardDescription className="font-medium">{label}</CardDescription>
        <span className="flex size-8 items-center justify-center rounded-lg bg-coral-50 text-coral-600">
          <Icon className="size-4" aria-hidden />
        </span>
      </CardHeader>
      <CardContent>
        <p className="font-heading text-2xl font-semibold text-navy-900 tabular-nums">{value}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

/** Type, year, fuel and colour under the vehicle's name; dashed when the driver hasn't given it yet. */
function VehicleChip({ children, isMissing = false }: { children: React.ReactNode; isMissing?: boolean }) {
  return (
    <Badge variant="outline" className={cn("rounded-full font-normal", isMissing ? "border-dashed text-muted-foreground" : "text-navy-900")}>
      {children}
    </Badge>
  );
}
