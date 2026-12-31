import { describe, expect, it } from "vitest";

import { SETTINGS_MENU, settingsSummaries, visibleSettingsMenu } from "@/lib/settings-menu";
import { SETTINGS_TABS } from "@/lib/settings-sections";

describe("settings menu", () => {
  it("has every settings page once", () => {
    const hrefs = SETTINGS_MENU.flatMap((g) => g.links.map((l) => l.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toEqual(expect.arrayContaining([...SETTINGS_TABS.map((t) => t.href), "/settings/apps"]));
  });

  it("leaves out pages a staff member can't open", () => {
    const hrefs = visibleSettingsMenu({ adminLevel: "SUPPORT", permissions: ["settings.view"] }).flatMap((g) => g.links.map((l) => l.href));
    expect(hrefs).toContain("/settings/fares");
    expect(hrefs).not.toContain("/team");
    expect(hrefs).not.toContain("/cities");
  });

  it("sums up the live values, leaving out what the API doesn't have", () => {
    const s = settingsSummaries({ currentMultiplier: 1, dynamicSurgeEnabled: false, cancelRateBlock: 0.5, passengerLatestVersion: "" });
    expect(s["/settings/fares"]).toBe("Peak 1× · Surge off");
    expect(s["/settings/drivers"]).toBe("Paused at 50% cancelled");
    expect(s["/settings/apps"]).toBe("");
  });
});
