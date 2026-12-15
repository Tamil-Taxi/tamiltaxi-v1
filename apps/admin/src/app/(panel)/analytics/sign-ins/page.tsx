import { LogInIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { LinkTabs } from "@/components/common/link-tabs";
import { ListFilters } from "@/components/common/list-filters";
import { EmptyState, PageHeader } from "@/components/common/page";
import { Pager } from "@/components/common/pager";
import { PhoneReveal } from "@/components/common/phone-reveal";
import { StatusBadge } from "@/components/common/status";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DAYS_FILTER, daysParam, parseDays } from "@/lib/analytics";
import { adminApi } from "@/lib/api";
import { formatCount, formatDate, formatTime, initials } from "@/lib/format";
import { pageSizeParam, param, parsePage, parsePageSize, withQuery } from "@/lib/paging";

export const metadata: Metadata = { title: "Sign-ins" };

const PATH = "/analytics/sign-ins";

export default async function SignInsPage({ searchParams }: PageProps<"/analytics/sign-ins">) {
  const sp = await searchParams;
  const isDriverApp = param(sp.app) === "driver";
  const days = parseDays(param(sp.days));
  const page = parsePage(sp.page);
  const pageSize = parsePageSize(sp.pageSize);
  const data = await adminApi.signIns({ app: isDriverApp ? "DRIVER" : "PASSENGER", days, page, pageSize });
  const query = { app: isDriverApp ? "driver" : undefined, days: daysParam(days), pageSize: pageSizeParam(pageSize) };

  return (
    <>
      <PageHeader
        title="Sign-ins"
        description={`${formatCount(data.total)} sign-ins to the ${isDriverApp ? "driver" : "rider"} app in the last ${days} days, newest first.`}
      />
      <LinkTabs
        active={isDriverApp ? "driver" : "rider"}
        tabs={[
          { value: "rider", label: "Riders", href: withQuery(PATH, { ...query, app: undefined }) },
          { value: "driver", label: "Drivers", href: withQuery(PATH, { ...query, app: "driver" }) },
        ]}
      />
      <ListFilters filters={[DAYS_FILTER]} />
      <Card className="gap-0 py-0">
        {data.items.length === 0 ? (
          <EmptyState
            icon={LogInIcon}
            title={`No ${isDriverApp ? "driver" : "rider"} sign-ins`}
            description={`Nobody signed in to the ${isDriverApp ? "driver" : "rider"} app in the last ${days} days.`}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-4">{isDriverApp ? "Driver" : "Rider"}</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Signed in</TableHead>
                <TableHead>New or returning</TableHead>
                {isDriverApp ? <TableHead className="pr-4">Driver account</TableHead> : <TableHead className="pr-4 text-right">Trips booked</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map(({ id, at, isFirst, user }) => (
                <TableRow key={id} className="group/row relative">
                  <TableCell className="pl-4">
                    <Link
                      href={isDriverApp && user.driver ? `/drivers/${user.driver.id}` : `/users/${user.id}`}
                      className="flex items-center gap-2.5 font-medium text-navy-900 after:absolute after:inset-0 hover:text-coral-600"
                    >
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-coral-50 text-xs font-semibold text-coral-600">{initials(user.name)}</AvatarFallback>
                      </Avatar>
                      <span className="truncate">
                        {user.name ?? <span className="font-normal text-muted-foreground">{user.deletedAt ? "Name removed" : "No name yet"}</span>}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell className="text-navy-700">
                    <PhoneReveal phone={user.phone} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-navy-700">
                    {formatDate(at)}
                    <span className="block text-xs text-muted-foreground">{formatTime(at)}</span>
                  </TableCell>
                  <TableCell>
                    {isFirst ? (
                      <Badge variant="secondary" className="rounded-full bg-coral-50 font-medium text-coral-700">
                        First time
                      </Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">Signed in again</span>
                    )}
                  </TableCell>
                  {isDriverApp ? (
                    <TableCell className="pr-4">
                      {user.driver ? <StatusBadge status={user.driver.status} /> : <span className="text-xs text-muted-foreground">Not registered yet</span>}
                    </TableCell>
                  ) : (
                    <TableCell className="pr-4 text-right font-medium tabular-nums">{formatCount(user._count.trips)}</TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <Pager path={PATH} query={query} page={data.page} pageSize={data.pageSize} total={data.total} noun="sign-ins" canResize />
      </Card>
    </>
  );
}
