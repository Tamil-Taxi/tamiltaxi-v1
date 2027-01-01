"use client";

import { ChevronsUpDownIcon, KeyRoundIcon, LogOutIcon, PaletteIcon, SettingsIcon, ShieldIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/lib/auth-actions";
import { formatPhone, initials } from "@/lib/format";

import { MyLoginDialog } from "./my-login-dialog";

const ROW = "group/row gap-3 rounded-xl px-2 py-1.5 text-sm font-medium";

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-8 items-center justify-center rounded-lg bg-muted text-navy-700 transition-colors group-focus/row:bg-card group-focus/row:text-coral-600">
      <Icon className="size-4 text-current" aria-hidden />
    </span>
  );
}

/**
 * The account menu, in the top bar or ([variant] "sidebar") as the card at the bottom of the sidebar. [email]: their panel sign-in email (null: none yet); undefined while the API can't say (no Change password item).
 * [role]: "Owner" or their staff role. */
export function UserMenu({
  name,
  phone,
  email,
  role,
  hasSettings,
  variant = "topbar",
}: {
  name: string | null;
  phone: string;
  email?: string | null;
  role: string;
  hasSettings: boolean;
  variant?: "topbar" | "sidebar";
}) {
  const isSidebar = variant === "sidebar";
  const label = name?.trim() || "Admin";
  const [isPending, startTransition] = useTransition();
  const [isLoginOpen, setLoginOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={isSidebar ? "outline" : "ghost"}
            className={isSidebar ? "h-auto w-full justify-start gap-2.5 rounded-xl bg-card p-2" : "h-10 gap-2 px-1.5 sm:px-2"}
            aria-label="Account menu"
          >
            <Avatar className={isSidebar ? "size-9" : "size-8"}>
              <AvatarFallback className="bg-coral-50 text-xs font-semibold text-coral-600 dark:text-coral-700">
                {name ? initials(name) : "A"}
              </AvatarFallback>
            </Avatar>
            <span className={isSidebar ? "min-w-0 flex-1 text-left" : "hidden text-left sm:block"}>
              <span className="block truncate text-sm leading-tight font-medium text-navy-900">{label}</span>
              <span className="flex items-center gap-1.5 text-xs leading-tight font-normal text-muted-foreground">
                {isSidebar && <span className="size-1.5 shrink-0 rounded-full bg-success" aria-hidden />}
                <span className="truncate">{isSidebar ? role : formatPhone(phone)}</span>
              </span>
            </span>
            {isSidebar && <ChevronsUpDownIcon className="text-muted-foreground" aria-hidden />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side={isSidebar ? "right" : "bottom"} align="end" sideOffset={isSidebar ? 14 : 8} className="w-72 rounded-2xl p-0 shadow-xl">
          <DropdownMenuLabel className="brand-wash flex items-center gap-3 p-4 font-normal">
            <span className="brand-tile flex size-11 shrink-0 items-center justify-center rounded-full text-base font-semibold shadow-sm" aria-hidden>
              {name ? initials(name) : "A"}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate text-[15px] font-semibold text-navy-900">{label}</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-coral-700 shadow-xs">
                  <ShieldIcon className="size-3" aria-hidden /> {role}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-navy-700">{email || formatPhone(phone)}</span>
            </span>
          </DropdownMenuLabel>
          <div className="grid gap-0.5 p-2">
            {hasSettings && (
              <DropdownMenuItem asChild className={ROW}>
                <Link href="/settings">
                  <RowIcon icon={SettingsIcon} /> Settings
                </Link>
              </DropdownMenuItem>
            )}
            {email !== undefined && (
              <DropdownMenuItem className={ROW} onSelect={() => setLoginOpen(true)}>
                <RowIcon icon={KeyRoundIcon} /> Change password
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild className={ROW}>
              <Link href="/settings/appearance">
                <RowIcon icon={PaletteIcon} /> Appearance
              </Link>
            </DropdownMenuItem>
          </div>
          <DropdownMenuSeparator className="mx-0 my-0" />
          <div className="p-2">
            <DropdownMenuItem
              variant="destructive"
              className={ROW}
              disabled={isPending}
              onSelect={(e) => {
                e.preventDefault();
                startTransition(() => logout());
              }}
            >
              <span className="flex size-8 items-center justify-center rounded-lg bg-error-tint text-error">
                <LogOutIcon className="size-4" aria-hidden />
              </span>
              {isPending ? "Signing out…" : "Log out"}
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
      {isLoginOpen && email !== undefined && <MyLoginDialog email={email} onClose={() => setLoginOpen(false)} />}
    </>
  );
}
