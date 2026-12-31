"use client";

import { ChevronsUpDownIcon, KeyRoundIcon, LogOutIcon, PaletteIcon, SettingsIcon, ShieldIcon } from "lucide-react";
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
              <AvatarFallback className="bg-coral-50 text-xs font-semibold text-coral-600">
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
        <DropdownMenuContent side={isSidebar ? "right" : "bottom"} align="end" sideOffset={isSidebar ? 12 : 4} className="w-60">
          <DropdownMenuLabel className="font-normal">
            <span className="block text-sm font-medium text-navy-900">{label}</span>
            <span className="block text-xs text-muted-foreground">{formatPhone(phone)}</span>
            {email && <span className="block truncate text-xs text-muted-foreground">{email}</span>}
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-warning-tint px-2 py-0.5 text-[11px] font-semibold text-warning-text">
              <ShieldIcon className="size-3" aria-hidden /> {role}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {hasSettings && (
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <SettingsIcon /> Settings
              </Link>
            </DropdownMenuItem>
          )}
          {email !== undefined && (
            <DropdownMenuItem onSelect={() => setLoginOpen(true)}>
              <KeyRoundIcon /> Change password
            </DropdownMenuItem>
          )}
          <DropdownMenuItem asChild>
            <Link href="/settings/appearance">
              <PaletteIcon /> Appearance
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={isPending}
            onSelect={(e) => {
              e.preventDefault();
              startTransition(() => logout());
            }}
          >
            <LogOutIcon /> {isPending ? "Signing out…" : "Log out"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {isLoginOpen && email !== undefined && <MyLoginDialog email={email} onClose={() => setLoginOpen(false)} />}
    </>
  );
}
