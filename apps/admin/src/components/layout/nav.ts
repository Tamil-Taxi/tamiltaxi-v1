import {
  BanknoteIcon,
  BellRingIcon,
  CarFrontIcon,
  CarIcon,
  ChartColumnIcon,
  ContactIcon,
  FileTextIcon,
  FlameIcon,
  GaugeIcon,
  HexagonIcon,
  HistoryIcon,
  IdCardIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  LifeBuoyIcon,
  MegaphoneIcon,
  RadarIcon,
  RouteIcon,
  ScrollTextIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldAlertIcon,
  SirenIcon,
  SmartphoneIcon,
  UserCheckIcon,
  UsersIcon,
  UsersRoundIcon,
  WorkflowIcon,
  type LucideIcon,
} from "lucide-react";

import { canOpen, isOwner, type AdminAccess } from "@/lib/access";

/** One page (URL). Pages of the same sidebar item show as a menu beside the page, or tabs above it on narrower screens. */
export interface NavPage {
  readonly href: string;
  readonly label: string;
  /** In the section menu (pages of a sidebar item with several). */
  readonly icon?: LucideIcon;
  /** Top-bar search hint when this list page is open (pages that support ?q). */
  readonly searchHint?: string;
}

/** A sidebar entry: one page, or several related pages shown as tabs (the link opens the first). */
export interface NavItem {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly pages: readonly [NavPage, ...NavPage[]];
}

export interface NavGroup {
  readonly label: string;
  readonly items: readonly NavItem[];
}

/** Where a sidebar item links to: its first page. */
export function hrefOf(item: NavItem): string {
  return item.pages[0].href;
}

/** True when the item's pages show as tabs. */
export function hasTabs(item: NavItem): boolean {
  return item.pages.length > 1;
}

/** Sidebar collections: about a dozen items, related pages grouped as tabs under one item. */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Dashboard", icon: LayoutDashboardIcon, pages: [{ href: "/", label: "Dashboard" }] },
      { label: "Live map", icon: RadarIcon, pages: [{ href: "/live", label: "Live map" }] },
      { label: "Heatmap", icon: FlameIcon, pages: [{ href: "/heatmap", label: "Heatmap" }] },
      { label: "Analytics", icon: ChartColumnIcon, pages: [{ href: "/analytics", label: "Analytics" }] },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Trips",
        icon: RouteIcon,
        pages: [
          { href: "/trips", label: "All trips", icon: RouteIcon, searchHint: "Search trips by id, pickup or drop" },
          { href: "/trips/missed", label: "Missed rides", icon: CarFrontIcon },
          { href: "/cancellation-fees", label: "Cancellation fees", icon: BanknoteIcon },
        ],
      },
      {
        label: "SOS & support",
        icon: ShieldAlertIcon,
        pages: [
          { href: "/safety", label: "SOS alerts", icon: SirenIcon },
          { href: "/support", label: "Support", icon: LifeBuoyIcon },
        ],
      },
    ],
  },
  {
    label: "People",
    items: [
      {
        label: "Drivers",
        icon: IdCardIcon,
        pages: [
          { href: "/drivers", label: "All drivers", icon: IdCardIcon, searchHint: "Search drivers by name, phone or plate" },
          { href: "/drivers/approvals", label: "Approvals", icon: UserCheckIcon, searchHint: "Search approvals by name, phone or plate" },
          { href: "/kyc", label: "Documents", icon: FileTextIcon },
          { href: "/drivers/vehicles", label: "Vehicles", icon: CarIcon, searchHint: "Search vehicles by plate, make, model or driver" },
        ],
      },
      {
        label: "Riders",
        icon: UsersIcon,
        pages: [
          { href: "/passengers", label: "Riders", icon: UsersIcon, searchHint: "Search riders by name or phone" },
          { href: "/users", label: "All accounts", icon: ContactIcon, searchHint: "Search all accounts by name, phone or email" },
        ],
      },
    ],
  },
  {
    label: "Engage",
    items: [
      {
        // Every message to riders and drivers: what sends itself, what admins send, what shows in the apps (9 Nov 2026).
        label: "Engage",
        icon: BellRingIcon,
        pages: [
          { href: "/engage", label: "Overview", icon: LayoutGridIcon },
          { href: "/engage/automations", label: "Automations", icon: WorkflowIcon },
          { href: "/engage/campaigns", label: "Campaigns", icon: MegaphoneIcon },
          { href: "/engage/in-app", label: "In-app", icon: SmartphoneIcon },
          { href: "/engage/history", label: "History", icon: HistoryIcon },
        ],
      },
    ],
  },
  {
    label: "Setup",
    items: [
      { label: "Cities & zones", icon: HexagonIcon, pages: [{ href: "/cities", label: "Cities & zones" }] },
      {
        label: "Settings",
        icon: SettingsIcon,
        pages: [
          // The overview, then by use case (lib/settings-sections.ts), then the apps' versions.
          { href: "/settings", label: "Overview" },
          { href: "/settings/fares", label: "Fares & fees" },
          { href: "/settings/dispatch", label: "Dispatch" },
          { href: "/settings/trips", label: "Trips" },
          { href: "/settings/drivers", label: "Drivers" },
          { href: "/settings/safety", label: "Safety & support" },
          { href: "/settings/apps", label: "Apps" },
          { href: "/settings/appearance", label: "Appearance" },
        ],
      },
      {
        label: "Team",
        icon: UsersRoundIcon,
        pages: [
          { href: "/team", label: "Staff", icon: UsersRoundIcon },
          { href: "/team/roles", label: "Roles", icon: KeyRoundIcon },
        ],
      },
      {
        label: "System",
        icon: ServerCogIcon,
        pages: [
          { href: "/system", label: "Server health", icon: ServerCogIcon },
          { href: "/audit", label: "Audit log", icon: ScrollTextIcon, searchHint: "Search audit log by action" },
          { href: "/travel-speeds", label: "Travel speeds", icon: GaugeIcon },
        ],
      },
    ],
  },
];

export const NAV: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/**
 * The sidebar an admin sees: pages they can't open are left out, and an item or collection with nothing left too
 * (support admins; lib/access.ts). Groups and items keep their labels, so compare those, not the objects.
 */
export function visibleNavGroups(access: AdminAccess | null): readonly NavGroup[] {
  if (isOwner(access)) return NAV_GROUPS;
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.flatMap((item) => {
      const pages = item.pages.filter((p) => canOpen(access, p.href));
      return pages.length ? [{ ...item, pages: pages as [NavPage, ...NavPage[]] }] : [];
    }),
  })).filter((group) => group.items.length > 0);
}

/** The group a nav item sits in (its collection). */
export function groupOf(item: NavItem): NavGroup {
  return NAV_GROUPS.find((g) => g.items.includes(item)) ?? NAV_GROUPS[0];
}

export interface ActivePage {
  readonly item: NavItem;
  readonly page: NavPage;
  /** The path is the page itself, not a detail page under it ("/drivers" vs "/drivers/abc"). */
  readonly isExact: boolean;
}

/**
 * The sidebar item and page a path belongs to, the longest page match winning: "/drivers/abc" → Drivers › All
 * drivers (a detail page), "/drivers/approvals" → Drivers › Approvals, "/kyc" → Drivers › Documents.
 */
export function activePage(pathname: string): ActivePage {
  let best: { item: NavItem; page: NavPage } | undefined;
  for (const item of NAV) {
    for (const page of item.pages) {
      const isMatch = page.href === "/" ? pathname === "/" : pathname === page.href || pathname.startsWith(`${page.href}/`);
      if (isMatch && (!best || page.href.length > best.page.href.length)) best = { item, page };
    }
  }
  const found = best ?? { item: NAV[0], page: NAV[0].pages[0] };
  return { ...found, isExact: pathname === found.page.href };
}

/** The sidebar item a path belongs to (detail pages included). */
export function activeNav(pathname: string): NavItem {
  return activePage(pathname).item;
}

/** Every page in sidebar order, with its item and group (the command palette lists these). */
export const NAV_PAGES: readonly { page: NavPage; item: NavItem; group: NavGroup }[] = NAV_GROUPS.flatMap((group) =>
  group.items.flatMap((item) => item.pages.map((page) => ({ page, item, group }))),
);

/** Default target of the top-bar search when the open page has no search. */
export const DEFAULT_SEARCH: NavPage = NAV_PAGES.find((p) => p.page.href === "/drivers")!.page;
