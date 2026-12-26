import { CarIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { LinkTabs } from "@/components/common/link-tabs";
import { ListFilters } from "@/components/common/list-filters";
import { EmptyState, PageHeader } from "@/components/common/page";
import { Pager } from "@/components/common/pager";
import { PlateBadge, StatusBadge } from "@/components/common/status";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { adminApi } from "@/lib/api";
import { formatCount, fuelLabel, vehicleLabel, vehicleName } from "@/lib/format";
import { param, pageSizeParam, parsePage, parsePageSize, withQuery } from "@/lib/paging";
import { DRIVER_VEHICLE_KINDS, FUEL_TYPES } from "@/lib/types";

export const metadata: Metadata = { title: "Vehicles" };

const DRIVEN_TABS: { value: "ALL" | "true" | "false"; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "true", label: "Being driven" },
  { value: "false", label: "Nobody driving" },
];

const notGiven = <span className="text-muted-foreground">Not given</span>;

/**
 * Drivers › Vehicles: every vehicle on record, one per plate. A vehicle stays listed when its driver changes vehicle
 * (Nobody driving); make, year and fuel read "Not given" on vehicles from before driver app 0.1.6.
 */
export default async function VehiclesPage({ searchParams }: PageProps<"/drivers/vehicles">) {
  const sp = await searchParams;
  const driven = param(sp.driven);
  const pageSize = parsePageSize(sp.pageSize);
  const query = {
    q: param(sp.q),
    driven: driven === "true" || driven === "false" ? driven : undefined,
    fuel: param(sp.fuel),
    vehicle: param(sp.vehicle),
  };
  const data = await adminApi.vehicles({ ...query, page: parsePage(sp.page), pageSize });
  const isFiltered = !!(query.q || query.driven || query.fuel || query.vehicle);
  const counts = { ALL: data.counts.driven + data.counts.notDriven, true: data.counts.driven, false: data.counts.notDriven };

  return (
    <>
      <PageHeader
        title="Vehicles"
        description={`${formatCount(data.total)} ${isFiltered ? "matching vehicles" : "vehicles on record"}. A vehicle stays here when its driver changes vehicle; open the driver to fix its details.`}
      />
      <LinkTabs
        active={query.driven ?? "ALL"}
        tabs={DRIVEN_TABS.map((t) => ({
          value: t.value,
          label: t.label,
          href: withQuery("/drivers/vehicles", { ...query, driven: t.value === "ALL" ? undefined : t.value, pageSize: pageSizeParam(pageSize) }),
          count: <span className="text-xs font-normal text-muted-foreground tabular-nums">{formatCount(counts[t.value])}</span>,
        }))}
      />
      <ListFilters
        searchPlaceholder="Plate, make, model or driver"
        filters={[
          { name: "fuel", label: "Fuels", options: FUEL_TYPES.map((f) => ({ value: f, label: fuelLabel(f) })) },
          { name: "vehicle", label: "Types", options: DRIVER_VEHICLE_KINDS.map((v) => ({ value: v, label: vehicleLabel(v) })) },
        ]}
      />
      <Card className="gap-0 py-0">
        {data.items.length === 0 ? (
          <EmptyState
            icon={CarIcon}
            title={isFiltered ? "No vehicles match" : "No vehicles yet"}
            description={isFiltered ? "Try another plate, name, tab or filter." : "Vehicles appear here once drivers register in the Tamil Taxi Driver app."}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">Plate</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Year</TableHead>
                <TableHead>Fuel</TableHead>
                <TableHead>Colour</TableHead>
                <TableHead>Driving now</TableHead>
                <TableHead className="pr-4">RC</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((v) => {
                const owner = v.owner && !v.owner.user.deletedAt ? v.owner : null;
                return (
                  <TableRow key={v.id}>
                    <TableCell className="pl-4">
                      <PlateBadge plate={v.plate} />
                    </TableCell>
                    <TableCell className="font-medium text-navy-900">{vehicleName(v.make, v.model)}</TableCell>
                    <TableCell className="text-navy-700">{vehicleLabel(v.kind)}</TableCell>
                    <TableCell className="text-navy-700 tabular-nums">{v.year ?? notGiven}</TableCell>
                    <TableCell className="text-navy-700">{v.fuel ? fuelLabel(v.fuel) : notGiven}</TableCell>
                    <TableCell className="text-navy-700">{v.color || "–"}</TableCell>
                    <TableCell>
                      {v.drivers.length > 0 ? (
                        v.drivers.map((d) => (
                          <Link key={d.id} href={`/drivers/${d.id}`} className="block font-medium text-navy-900 hover:text-coral-600">
                            {d.user.name?.trim() || "Unnamed driver"}
                          </Link>
                        ))
                      ) : (
                        <span className="text-muted-foreground">
                          Nobody
                          {owner && (
                            <span className="block text-xs">
                              Owner:{" "}
                              <Link href={`/drivers/${owner.id}`} className="text-coral-600 hover:underline">
                                {owner.user.name ?? "a driver"}
                              </Link>
                            </span>
                          )}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="space-y-1 pr-4">
                      {v.drivers.some((d) => d.documents[0]) ? (
                        v.drivers.map((d) => (d.documents[0] ? <div key={d.id}><StatusBadge status={d.documents[0].status} /></div> : null))
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <Pager
          path="/drivers/vehicles"
          query={{ ...query, pageSize: pageSizeParam(pageSize) }}
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          noun="vehicles"
          canResize
        />
      </Card>
    </>
  );
}
