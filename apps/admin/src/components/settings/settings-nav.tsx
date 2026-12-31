"use client";

import { LockKeyholeIcon, SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import type { AdminAccess } from "@/lib/access";
import { SETTINGS_OVERVIEW, visibleSettingsMenu, type SettingsLink } from "@/lib/settings-menu";
import { cn } from "@/lib/utils";

import { LoginButton } from "./login-button";

const ITEM = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-navy-700 transition-colors hover:bg-muted hover:text-navy-900";

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{children}</p>;
}

/** The Settings menu, from 1280 px up; narrower screens keep the page tabs. [email] undefined: the API can't say. */
export function SettingsNav({ access, email }: { access: AdminAccess | null; email: string | null | undefined }) {
  const pathname = usePathname();
  const item = ({ href, label, icon: Icon }: SettingsLink) => {
    const isActive = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={isActive ? "page" : undefined}
        className={cn(ITEM, isActive && "bg-coral-50 text-coral-600 hover:bg-coral-50 hover:text-coral-600")}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        {label}
      </Link>
    );
  };
  return (
    <aside className="sticky top-16 -my-8 -ml-6 hidden h-[calc(100vh-4rem)] overflow-y-auto border-r bg-card px-3 py-6 xl:block">
      <p className="mb-3 flex items-center gap-2.5 px-2.5 font-heading font-semibold text-navy-900">
        <SettingsIcon className="size-4" aria-hidden /> Settings
      </p>
      <nav aria-label="Settings sections" className="grid gap-5">
        {item(SETTINGS_OVERVIEW)}
        {email !== undefined && (
          <div className="grid gap-0.5">
            <GroupLabel>Account</GroupLabel>
            <LoginButton email={email} className={ITEM}>
              <LockKeyholeIcon className="size-4 shrink-0" aria-hidden /> Login & security
            </LoginButton>
          </div>
        )}
        {visibleSettingsMenu(access).map((g) => (
          <div key={g.label} className="grid gap-0.5">
            <GroupLabel>{g.label}</GroupLabel>
            {g.links.map(item)}
          </div>
        ))}
      </nav>
    </aside>
  );
}
