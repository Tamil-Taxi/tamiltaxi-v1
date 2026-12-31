import { ChevronRightIcon, LockKeyholeIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/common/page";
import { LoginButton } from "@/components/settings/login-button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { canOpen, isOwner } from "@/lib/access";
import { getAccess } from "@/lib/access-server";
import { adminApi } from "@/lib/api";
import { formatPhone, initials } from "@/lib/format";
import { param } from "@/lib/paging";
import { SETTINGS_MENU, settingsSummaries, visibleSettingsMenu, type SettingsLink } from "@/lib/settings-menu";
import { hrefForOldSection } from "@/lib/settings-sections";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings" };

/** The big cards, with their icon colours; every other page is a row in the lists below. */
const CARDS: Readonly<Record<string, string>> = {
  "/settings/fares": "bg-coral-50 text-coral-600",
  "/settings/dispatch": "bg-info-tint text-navy-700",
  "/settings/safety": "bg-success-tint text-success-text",
  "/settings/apps": "bg-warning-tint text-warning-text",
};

const ROW = "flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-muted/60";

function RowBody({ icon: Icon, label, text }: { icon: LucideIcon; label: string; text: string }) {
  return (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-navy-700">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-navy-900">{label}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </>
  );
}

function RowList({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{title}</h2>
      <Card className="gap-0 divide-y py-0">{children}</Card>
    </section>
  );
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Settings › Overview: who is signed in, and every section with what it is set to now. */
export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  // Old links to a section of the single Settings page (?section=…).
  const moved = hrefForOldSection(param((await searchParams).section));
  if (moved) redirect(moved);

  const me = await getAccess();
  const [settings, cities, team] = await Promise.all([
    adminApi.settings(),
    canOpen(me, "/cities") ? adminApi.cities().catch(() => null) : null,
    canOpen(me, "/team") ? adminApi.team().catch(() => null) : null,
  ]);
  const live: Record<string, string> = {
    ...settingsSummaries(settings),
    ...(cities && { "/cities": `${count(cities.length, "city", "cities")} · ${cities.filter((c) => c.isActive).length} active` }),
    ...(team && { "/team": count(team.staff.length, "person", "people"), "/team/roles": count(team.roles.length, "role", "roles") }),
  };
  const textOf = (l: SettingsLink) => live[l.href] || l.description;

  const cards = SETTINGS_MENU.flatMap((g) => g.links).filter((l) => l.href in CARDS);
  const rows = visibleSettingsMenu(me)
    .flatMap((g) => g.links)
    .filter((l) => !(l.href in CARDS));
  const rideRows = rows.filter((l) => !l.href.startsWith("/team"));
  const accessRows = rows.filter((l) => l.href.startsWith("/team"));
  const row = (l: SettingsLink) => (
    <Link key={l.href} href={l.href} className={ROW}>
      <RowBody icon={l.icon} label={l.label} text={textOf(l)} />
    </Link>
  );

  return (
    <div className="max-w-6xl">
      <PageHeader title="Settings" description="Your account and how Tamil Taxi runs, in one place. Pick a section to manage it." />
      <div className="grid gap-5">
        {me && (
          <Card className="flex-row flex-wrap items-center gap-4 p-5">
            <Avatar className="size-12">
              <AvatarFallback className="bg-coral-50 font-semibold text-coral-600">{me.name ? initials(me.name) : "A"}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-semibold text-navy-900">{me.name?.trim() || "Admin"}</p>
              <p className="truncate text-sm text-muted-foreground">{me.email ?? formatPhone(me.phone)}</p>
            </div>
            <span className="rounded-full bg-warning-tint px-2.5 py-0.5 text-xs font-medium text-warning-text">{isOwner(me) ? "Owner" : (me.role?.name ?? "Staff")}</span>
            <LoginButton email={me.email} className="rounded-lg border bg-card px-3 py-1.5 text-sm font-medium text-navy-900 transition-colors hover:bg-muted">
              Edit sign-in
            </LoginButton>
          </Card>
        )}

        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {cards.map((l) => (
            <Link key={l.href} href={l.href} className="group rounded-xl">
              <Card className="h-full gap-4 p-5 transition-shadow group-hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className={cn("flex size-10 items-center justify-center rounded-lg", CARDS[l.href])}>
                    <l.icon className="size-5" aria-hidden />
                  </span>
                  <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden />
                </div>
                <div>
                  <p className="text-sm font-semibold text-navy-900">{l.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{textOf(l)}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-2">
          <RowList title="Rides & drivers">{rideRows.map(row)}</RowList>
          {(me || accessRows.length > 0) && (
            <RowList title="Access & security">
              {accessRows.map(row)}
              {me && (
                <LoginButton email={me.email} className={ROW}>
                  <RowBody icon={LockKeyholeIcon} label="Login & security" text="Change your email or password" />
                </LoginButton>
              )}
            </RowList>
          )}
        </div>
      </div>
    </div>
  );
}
