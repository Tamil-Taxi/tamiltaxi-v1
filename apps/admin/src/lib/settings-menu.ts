// The Settings menu (left of every Settings page) and the live one-liners on Settings › Overview. Pure data, tested.
import {
  BanknoteIcon,
  CarIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  PaletteIcon,
  RadarIcon,
  RouteIcon,
  ShieldCheckIcon,
  SmartphoneIcon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";

import { canOpen, type AdminAccess } from "./access";
import type { SettingsRecord } from "./types";

export interface SettingsLink {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
  /** Shown on the overview when there is no live value to show. */
  readonly description: string;
}

export interface SettingsGroup {
  readonly label: string;
  readonly links: readonly SettingsLink[];
}

export const SETTINGS_OVERVIEW: SettingsLink = { href: "/settings", label: "Overview", icon: LayoutGridIcon, description: "" };

/** In the Account group, beside Login & security. */
export const SETTINGS_APPEARANCE: SettingsLink = { href: "/settings/appearance", label: "Appearance", icon: PaletteIcon, description: "Light or dark, and the accent colour" };

/** Staff and roles are pages of their own, linked here because people look for them under Settings. */
export const SETTINGS_MENU: readonly SettingsGroup[] = [
  {
    label: "Rides",
    links: [
      { href: "/settings/fares", label: "Fares & fees", icon: BanknoteIcon, description: "Surge, night fares, waiting and cancellation" },
      { href: "/settings/dispatch", label: "Dispatch", icon: RadarIcon, description: "How a booking finds its driver" },
      { href: "/settings/trips", label: "Trips", icon: RouteIcon, description: "Arriving, waiting and trips that stall" },
    ],
  },
  {
    label: "Drivers & safety",
    links: [
      { href: "/settings/drivers", label: "Drivers", icon: CarIcon, description: "Approval and cancellation rules" },
      { href: "/settings/safety", label: "Safety & support", icon: ShieldCheckIcon, description: "SOS, ride checks and the support number" },
    ],
  },
  {
    label: "Admin",
    links: [
      { href: "/settings/apps", label: "Apps", icon: SmartphoneIcon, description: "Versions and Google Play links" },
      { href: "/team", label: "Staff", icon: UsersRoundIcon, description: "Who can sign in to this panel" },
      { href: "/team/roles", label: "Roles", icon: KeyRoundIcon, description: "What each staff member may do" },
    ],
  },
];

/** The menu without the pages this admin can't open. */
export function visibleSettingsMenu(access: AdminAccess | null): readonly SettingsGroup[] {
  return SETTINGS_MENU.map((g) => ({ ...g, links: g.links.filter((l) => canOpen(access, l.href)) })).filter((g) => g.links.length > 0);
}

const onOff = (value: unknown) => (value ? "on" : "off");

/** What each settings page is set to now, by href. A value this API doesn't have is left out. */
export function settingsSummaries(s: Partial<SettingsRecord>): Readonly<Record<string, string>> {
  const has = (key: string) => s[key] !== undefined && s[key] !== "";
  const line = (...parts: (string | false)[]) => parts.filter(Boolean).join(" · ");
  return {
    "/settings/fares": line(
      has("currentMultiplier") && `Peak ${s.currentMultiplier}×`,
      has("dynamicSurgeEnabled") && `Surge ${onOff(s.dynamicSurgeEnabled)}`,
      has("cancellationFeeEnabled") && `Cancellation fee ${onOff(s.cancellationFeeEnabled)}`,
    ),
    "/settings/dispatch": line(has("searchRadiusKm") && has("maxSearchRadiusKm") && `Searches ${s.searchRadiusKm} km, up to ${s.maxSearchRadiusKm} km`),
    "/settings/trips": line(has("noShowWaitMin") && `No-show wait ${s.noShowWaitMin} min`, has("arrivalRadiusM") && `Arrived within ${s.arrivalRadiusM} m`),
    "/settings/drivers": line(
      has("driverAutoApprove") && `Auto-approve ${onOff(s.driverAutoApprove)}`,
      has("cancelRateBlock") && `Paused at ${Math.round(Number(s.cancelRateBlock) * 100)}% cancelled`,
    ),
    "/settings/safety": line(has("sosAdminAlert") && `SOS push ${onOff(s.sosAdminAlert)}`, has("supportPhone") && `Support ${s.supportPhone}`),
    "/settings/apps": line(has("passengerLatestVersion") && `Rider ${s.passengerLatestVersion}`, has("driverLatestVersion") && `Driver ${s.driverLatestVersion}`),
  };
}
