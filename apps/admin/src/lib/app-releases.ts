// Settings › Apps: each app's latest version, minimum version and Google Play link (keys of GET/PUT /admin/settings,
// apps/api/src/modules/settings/settings.defaults.ts). Pure helpers shared by the page, its Server Action and the tests.
import type { AppReleaseSettings } from "./types";

/** The app keys with the API's defaults. Edited on Settings › Apps, not on the main Settings page. */
export const APP_RELEASE_DEFAULTS: AppReleaseSettings = {
  passengerLatestVersion: "",
  passengerMinVersion: "",
  passengerStoreUrl: "https://play.google.com/store/apps/details?id=com.tamiltaxi.passenger",
  driverLatestVersion: "",
  driverMinVersion: "",
  driverStoreUrl: "https://play.google.com/store/apps/details?id=com.tamiltaxi.driver",
};

export const APP_RELEASE_KEYS = Object.keys(APP_RELEASE_DEFAULTS) as (keyof AppReleaseSettings)[];

export function isAppReleaseKey(key: string): key is keyof AppReleaseSettings {
  return (APP_RELEASE_KEYS as string[]).includes(key);
}

/** The app values from a settings response, and whether this API has them at all (older APIs: defaults, read-only). */
export function readAppReleases(settings: Record<string, number | boolean | string> | null): { values: AppReleaseSettings; isSupported: boolean } {
  const isSupported = !!settings && APP_RELEASE_KEYS.every((k) => typeof settings[k] === "string");
  if (!settings || !isSupported) return { values: APP_RELEASE_DEFAULTS, isSupported };
  return { values: Object.fromEntries(APP_RELEASE_KEYS.map((k) => [k, settings[k]])) as unknown as AppReleaseSettings, isSupported };
}

export interface AppInfo {
  readonly name: string;
  readonly packageName: string;
  /** In public/apps (the launcher icon, 128 px). */
  readonly icon: string;
  /** The first version with the update screen; older ones keep working whatever the minimum. */
  readonly firstWithUpdateScreen: string;
  readonly latestKey: keyof AppReleaseSettings;
  readonly minKey: keyof AppReleaseSettings;
  readonly storeKey: keyof AppReleaseSettings;
}

export const APPS: readonly AppInfo[] = [
  {
    name: "Tamil Taxi",
    packageName: "com.tamiltaxi.passenger",
    icon: "/apps/rider.png",
    firstWithUpdateScreen: "0.1.4",
    latestKey: "passengerLatestVersion",
    minKey: "passengerMinVersion",
    storeKey: "passengerStoreUrl",
  },
  {
    name: "Tamil Taxi Driver",
    packageName: "com.tamiltaxi.driver",
    icon: "/apps/driver.png",
    firstWithUpdateScreen: "0.1.5",
    latestKey: "driverLatestVersion",
    minKey: "driverMinVersion",
    storeKey: "driverStoreUrl",
  },
];

/**
 * Compares dotted versions as the apps do (packages/tamiltaxi_data app_config.dart): -1, 0 or 1; "0.1.10" is newer
 * than "0.1.9", a build after + or - is ignored, missing parts count as 0. Null when either isn't a version.
 */
export function compareVersions(a: string, b: string): number | null {
  const parts = (v: string): number[] | null => {
    const core = v.trim().split(/[+-]/)[0];
    if (!core) return null;
    const p = core.split(".").map((n) => (/^\d+$/.test(n) ? Number(n) : Number.NaN));
    return p.some(Number.isNaN) ? null : p;
  };
  const x = parts(a);
  const y = parts(b);
  if (!x || !y) return null;
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

/** What the minimum does, for the app's card. */
export function minimumSummary(app: AppInfo, minVersion: string): { isForced: boolean; text: string } {
  const min = minVersion.trim();
  if (!min) return { isForced: false, text: "No forced update: every version can be used." };
  return { isForced: true, text: `Versions older than ${min} show “${app.name} needs to be updated” and can't be used until updated.` };
}
