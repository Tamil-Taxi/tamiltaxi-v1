import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { NAV } from "@/components/layout/nav";
import { isAppReleaseKey } from "@/lib/app-releases";
import { isReminderKey } from "@/lib/automations";
import { SETTINGS_TABS, hrefForOldSection, matchFields, tabOf } from "@/lib/settings-sections";

/** The API's setting keys, read from settings.defaults.ts (one `key: value,` per line inside SETTING_DEFAULTS). */
function apiSettingKeys(): string[] {
  const file = fileURLToPath(new URL("../../api/src/modules/settings/settings.defaults.ts", import.meta.url));
  const body = readFileSync(file, "utf8").split("export const SETTING_DEFAULTS = {")[1].split("\n} as const")[0];
  return [...body.matchAll(/^ {2}([a-zA-Z]+):/gm)].map((m) => m[1]);
}

describe("settings tabs", () => {
  const placed = SETTINGS_TABS.flatMap((t) => t.sections.flatMap((s) => s.fields.map((f) => f.key)));

  it("give every API setting one place (reminders and app versions have their own pages)", () => {
    const keys = apiSettingKeys().filter((k) => !isReminderKey(k) && !isAppReleaseKey(k));
    expect(keys.length).toBeGreaterThan(40);
    expect([...placed].sort()).toEqual([...keys].sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("are the Settings tabs in the sidebar, the overview first, Apps and Appearance last", () => {
    const settings = NAV.find((i) => i.label === "Settings");
    expect(settings?.pages.map((p) => p.href)).toEqual(["/settings", ...SETTINGS_TABS.map((t) => t.href), "/settings/apps", "/settings/appearance"]);
    expect(settings?.pages.map((p) => p.label).slice(1, -2)).toEqual(SETTINGS_TABS.map((t) => t.label));
    expect(tabOf("fares")?.href).toBe("/settings/fares");
    expect(tabOf("dispatch")?.href).toBe("/settings/dispatch");
    expect(tabOf("apps")).toBeUndefined();
  });

  it("send old ?section= links to the tab that has the section now", () => {
    expect(hrefForOldSection("pricing-surge")).toBe("/settings/fares");
    expect(hrefForOldSection("dispatch-eta")).toBe("/settings/dispatch");
    expect(hrefForOldSection("trip-timeouts")).toBe("/settings/trips");
    expect(hrefForOldSection("driver-cancellations")).toBe("/settings/drivers");
    expect(hrefForOldSection("support")).toBe("/settings/safety");
    expect(hrefForOldSection("nonsense")).toBeNull();
    expect(hrefForOldSection(undefined)).toBeNull();
  });

  it("find settings by words in the label, hint or section title", () => {
    const sections = SETTINGS_TABS.flatMap((t) => t.sections);
    const notMoving = sections.find((s) => s.title === "Driver not moving")!;
    expect(matchFields(notMoving, "not moving")).toHaveLength(notMoving.fields.length);
    const search = sections.find((s) => s.title === "Search & offers")!;
    expect(matchFields(search, "radius").map((f) => f.key)).toEqual(["searchRadiusKm", "maxSearchRadiusKm", "searchExpandSeconds"]);
    expect(matchFields(search, "")).toHaveLength(search.fields.length);
  });
});
