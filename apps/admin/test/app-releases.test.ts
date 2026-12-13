import { describe, expect, it } from "vitest";

import { APP_RELEASE_DEFAULTS, APPS, compareVersions, isAppReleaseKey, minimumSummary, readAppReleases } from "@/lib/app-releases";
import { validateSettings } from "@/lib/validation";

describe("app versions", () => {
  it("compares versions like the apps do", () => {
    expect(compareVersions("0.1.10", "0.1.9")).toBe(1);
    expect(compareVersions("0.1.3", "0.1.4")).toBe(-1);
    expect(compareVersions("0.1.4+6", "0.1.4")).toBe(0);
    expect(compareVersions("0.2", "0.2.0")).toBe(0);
    expect(compareVersions("", "0.1.4")).toBeNull();
    expect(compareVersions("v1", "1")).toBeNull();
  });

  it("reads the app keys, or falls back to read-only defaults on an older API", () => {
    expect(readAppReleases({ maxMultiplier: 1.5 })).toEqual({ values: APP_RELEASE_DEFAULTS, isSupported: false });
    const live = readAppReleases({ ...APP_RELEASE_DEFAULTS, driverMinVersion: "0.1.5", maxMultiplier: 1.5 });
    expect(live.isSupported).toBe(true);
    expect(live.values.driverMinVersion).toBe("0.1.5");
    expect(live.values).not.toHaveProperty("maxMultiplier");
    expect(isAppReleaseKey("passengerStoreUrl")).toBe(true);
    expect(isAppReleaseKey("supportPhone")).toBe(false);
  });

  it("accepts the defaults and a minimum up to the latest version", () => {
    expect(validateSettings({ ...APP_RELEASE_DEFAULTS })).toEqual({});
    expect(validateSettings({ ...APP_RELEASE_DEFAULTS, passengerLatestVersion: "0.1.5", passengerMinVersion: "0.1.5" })).toEqual({});
  });

  it("never lets the minimum lock everyone out", () => {
    const tooNew = validateSettings({ ...APP_RELEASE_DEFAULTS, driverLatestVersion: "0.1.5", driverMinVersion: "0.2.0" });
    expect(tooNew.driverMinVersion).toMatch(/newer than the latest version \(0\.1\.5\)/);
    const noLatest = validateSettings({ ...APP_RELEASE_DEFAULTS, passengerMinVersion: "0.1.4" });
    expect(noLatest.passengerMinVersion).toMatch(/latest version on Google Play first/);
  });

  it("refuses odd versions and links", () => {
    const e = validateSettings({ ...APP_RELEASE_DEFAULTS, passengerLatestVersion: "v0.1", driverStoreUrl: "play.google.com/x" });
    expect(e.passengerLatestVersion).toMatch(/0\.1\.4/);
    expect(e.driverStoreUrl).toMatch(/https/);
  });

  it("says what the minimum does", () => {
    expect(minimumSummary(APPS[0], "").isForced).toBe(false);
    const forced = minimumSummary(APPS[1], " 0.1.5 ");
    expect(forced.isForced).toBe(true);
    expect(forced.text).toContain("older than 0.1.5");
    expect(forced.text).toContain("Tamil Taxi Driver needs to be updated");
  });
});
