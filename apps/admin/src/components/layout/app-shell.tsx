"use client";

import { ChevronDownIcon, MenuIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";

import { Wordmark } from "@/components/common/wordmark";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { canOpen, type AdminAccess } from "@/lib/access";
import { cn } from "@/lib/utils";

import { CommandPalette } from "./command-palette";
import { activePage, groupOf, hasTabs, hrefOf, visibleNavGroups } from "./nav";
import { PageTabs } from "./page-tabs";
import { SectionAside, SectionLink, SlideIn } from "./section-nav";

// Collapsed sidebar groups, per browser (a convenience: everything works without storage).
const COLLAPSED_KEY = "tt-admin-nav-collapsed";
const COLLAPSED_EVENT = "tt-admin-nav-collapsed";

function subscribeCollapsed(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(COLLAPSED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(COLLAPSED_EVENT, onChange);
  };
}

function readCollapsed(): string {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeCollapsed(labels: ReadonlySet<string>): void {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, [...labels].join("|"));
  } catch {
    // Private window or blocked storage: the group still toggles until the next render.
  }
  window.dispatchEvent(new Event(COLLAPSED_EVENT));
}

function SidebarNav({
  pathname,
  access,
  badges,
  tags,
  hidden,
  onNavigate,
}: {
  access: AdminAccess | null;
  pathname: string;
  badges?: Record<string, React.ReactNode>;
  tags?: Record<string, React.ReactNode>;
  /** Items shown elsewhere (Settings sits at the bottom of the sidebar). */
  hidden?: string;
  onNavigate?: () => void;
}) {
  const current = activePage(pathname).item;
  const currentGroup = groupOf(current);
  const raw = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => "");
  const collapsed = useMemo(() => new Set(raw ? raw.split("|") : []), [raw]);

  return (
    <nav aria-label="Main" className="flex flex-col gap-3">
      {visibleNavGroups(access).map((group) => {
        const isCurrentGroup = group.label === currentGroup.label;
        // The collection holding the open page always stays open.
        const isOpen = isCurrentGroup || !collapsed.has(group.label);
        const listId = `nav-${group.label.toLowerCase().replace(/\W+/g, "-")}`;
        return (
          <div key={group.label} className="flex flex-col gap-0.5">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={listId}
              disabled={isCurrentGroup}
              onClick={() => {
                const next = new Set(collapsed);
                if (next.has(group.label)) next.delete(group.label);
                else next.add(group.label);
                writeCollapsed(next);
              }}
              className="group/nav flex items-center gap-1.5 rounded-md px-3 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase hover:text-navy-900 disabled:cursor-default disabled:hover:text-muted-foreground"
            >
              <span className="flex-1 text-left">{group.label}</span>
              {/* Badges of a closed collection move to its header, so nothing urgent is hidden. */}
              {!isOpen && group.items.map((item) => <span key={item.label}>{badges?.[hrefOf(item)]}</span>)}
              {!isCurrentGroup && (
                <ChevronDownIcon className={cn("size-3.5 transition-transform", !isOpen && "-rotate-90")} aria-hidden />
              )}
            </button>
            {isOpen && (
              <ul id={listId} className="flex flex-col gap-0.5">
                {group.items.filter((item) => item.label !== hidden).map((item) => {
                  const isActive = item.label === current.label;
                  const href = hrefOf(item);
                  const Icon = item.icon;
                  return (
                    <li key={item.label}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-lg border border-transparent px-3 py-1.5 text-sm font-medium text-navy-700 transition-colors hover:bg-muted hover:text-navy-900",
                          isActive && "brand-active font-semibold text-navy-900 [&>svg]:text-coral-600 dark:[&>svg]:text-coral-700",
                        )}
                      >
                        <Icon className="size-4.5" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        {tags?.[href]}
                        {badges?.[href]}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

/** Sidebar (desktop) / sheet (mobile) + top bar around every signed-in page. */
export function AppShell({
  access,
  userMenu,
  accountCard,
  badges,
  tabBadges,
  tags,
  children,
}: {
  /** The signed-in admin's level and cities: support admins don't see owner-only pages. */
  access: AdminAccess | null;
  userMenu: React.ReactNode;
  /** The account menu as a card, at the bottom of the sidebar. */
  accountCard: React.ReactNode;
  /**
   * Server-rendered counters next to sidebar items, keyed by the item's link (its first page, e.g. "/drivers" for
   * approvals + documents together); shown on a collapsed group too.
   */
  badges?: Record<string, React.ReactNode>;
  /** Counters on the page tabs, keyed by page href (e.g. "/kyc"). */
  tabBadges?: Record<string, React.ReactNode>;
  /** Quiet labels next to sidebar items (e.g. "Off"), only on the item itself. */
  tags?: Record<string, React.ReactNode>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isMenuOpen, setMenuOpen] = useState(false);
  const { item: section, isExact } = activePage(pathname);
  // Map pages use the whole window (a city's service area, zones and drivers; the Live map and Heatmap), and so do
  // the Settings tabs (each section's explanation beside its fields).
  const isSettings = section.label === "Settings";
  const isWide = /^\/cities\/[^/]+/.test(pathname) || pathname === "/live" || pathname === "/heatmap" || isSettings;
  // Related pages show on each of them as a menu on the left from 2xl up (the tables need the width), else as tabs (not on detail pages like /drivers/abc).
  const visibleTabs = section.pages.filter((p) => visibleNavGroups(access).some((g) => g.items.some((i) => i.pages.some((v) => v.href === p.href))));
  const tabs = hasTabs(section) && isExact && visibleTabs.length > 1 ? visibleTabs.map((p) => ({ href: p.href, label: p.label, icon: p.icon, badge: tabBadges?.[p.href] })) : null;

  // Settings has its own grouped menu (settings-nav.tsx, from xl up).
  const hasMenu = tabs && !isSettings;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r bg-sidebar pt-6 lg:flex">
        <Link href="/" className="mb-6 px-7" aria-label="Tamil Taxi admin home">
          <Wordmark className="text-[28px]" />
          <span className="mt-1 block text-xs font-medium tracking-wide text-muted-foreground uppercase">Admin</span>
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          <SidebarNav pathname={pathname} access={access} badges={badges} tags={tags} hidden="Settings" />
        </div>
        <div className="grid gap-2 border-t px-4 py-3">
          {canOpen(access, "/settings") && (
            <Link
              href="/settings"
              aria-current={isSettings ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg border border-transparent px-3 py-1.5 text-sm font-medium text-navy-700 transition-colors hover:bg-muted hover:text-navy-900",
                isSettings && "brand-active font-semibold text-navy-900 [&>svg]:text-coral-600 dark:[&>svg]:text-coral-700",
              )}
            >
              <SettingsIcon className="size-4.5" aria-hidden /> Settings
            </Link>
          )}
          {accountCard}
        </div>
      </aside>

      <Sheet open={isMenuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 overflow-y-auto px-4 py-6">
          <SheetHeader className="mb-4 p-0 px-3">
            <SheetTitle>
              <Wordmark className="text-[28px]" />
            </SheetTitle>
            <SheetDescription>Admin</SheetDescription>
          </SheetHeader>
          <SidebarNav pathname={pathname} access={access} badges={badges} tags={tags} onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <MenuIcon />
          </Button>
          <p className="font-heading text-lg font-semibold text-navy-900 lg:hidden">{section.label}</p>
          <CommandPalette pathname={pathname} access={access} />
          <div className="ml-auto">{userMenu}</div>
        </header>
        <div className={cn("flex-1", hasMenu && "2xl:grid 2xl:grid-cols-[14.5rem_minmax(0,1fr)]")}>
          {hasMenu && (
            <SectionAside key={section.label} title={section.label} icon={section.icon} className="2xl:block">
              <nav aria-label={section.label} className="grid gap-1">
                {tabs.map((t, i) => (
                  <SlideIn key={t.href} index={i}>
                    <SectionLink {...t} isActive={t.href === pathname} />
                  </SlideIn>
                ))}
              </nav>
            </SectionAside>
          )}
          <main className={cn("mx-auto w-full min-w-0 px-4 py-6 sm:px-6 lg:py-8", isWide ? "max-w-none" : "max-w-7xl", hasMenu && "2xl:ml-0")}>
            {tabs && <PageTabs tabs={tabs} active={pathname} label={section.label} className={isSettings ? "xl:hidden" : "2xl:hidden"} />}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
