import { AppKind, type DriverStatus, PromoPlacement } from '../../generated/prisma/enums.js';

/** Largest picture the admin may upload: a full-screen JPG is ~300–600 KB, and riders download it on mobile data. */
export const MAX_PROMO_BYTES = 2 * 1024 * 1024;

/** A splash this close to its start is sent early, so phones have it on disk for the festival's first launch. */
export const SPLASH_LEAD_MS = 3 * 24 * 60 * 60 * 1000;

/** A promo as the passenger app gets it: the picture is a path under the API (`/promos/<id>/image`). */
export interface PromoView {
  readonly id: string;
  readonly title: string;
  readonly imagePath: string;
  readonly linkUrl: string | null;
  readonly startsAt: string;
  readonly endsAt: string | null;
}

/** GET /promos: the splash (live, or starting within [SPLASH_LEAD_MS]) and the live banners, in order. */
export interface Promos {
  readonly splash: PromoView | null;
  readonly banners: PromoView[];
}

/** A popup as an app gets it: the picture, and the button that opens [linkUrl]. */
export interface PopupView extends PromoView {
  readonly buttonLabel: string;
  readonly linkUrl: string;
}

/** The columns these choices need (never the picture's bytes). */
export interface PromoRow {
  readonly id: string;
  readonly placement: PromoPlacement;
  readonly app: AppKind;
  readonly title: string;
  readonly linkUrl: string | null;
  readonly buttonLabel: string | null;
  readonly cityIds: readonly string[];
  readonly driverStatuses: readonly DriverStatus[];
  readonly sortOrder: number;
  readonly isActive: boolean;
  readonly startsAt: Date;
  readonly endsAt: Date | null;
  readonly createdAt: Date;
}

export function toView(p: PromoRow): PromoView {
  return {
    id: p.id,
    title: p.title,
    imagePath: `/promos/${p.id}/image`,
    linkUrl: p.linkUrl,
    startsAt: p.startsAt.toISOString(),
    endsAt: p.endsAt?.toISOString() ?? null,
  };
}

/**
 * What the passenger app shows at [now]: of the shown, unended splashes the newest live one (else the soonest to start
 * within [SPLASH_LEAD_MS]); every live banner by `sortOrder`, then newest first.
 */
export function pickPromos(rows: readonly PromoRow[], now: Date): Promos {
  const t = now.getTime();
  const unended = rows.filter((p) => p.isActive && (!p.endsAt || p.endsAt.getTime() > t));
  const isLive = (p: PromoRow) => p.startsAt.getTime() <= t;
  const newest = (a: PromoRow, b: PromoRow) => b.createdAt.getTime() - a.createdAt.getTime();

  const splashes = unended.filter((p) => p.placement === PromoPlacement.SPLASH);
  const live = splashes.filter(isLive).sort(newest)[0];
  const next = splashes
    .filter((p) => !isLive(p) && p.startsAt.getTime() - t <= SPLASH_LEAD_MS)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];
  const splash = live ?? next;

  const banners = unended
    .filter((p) => p.placement === PromoPlacement.BANNER && isLive(p))
    .sort((a, b) => a.sortOrder - b.sortOrder || newest(a, b));
  return { splash: splash ? toView(splash) : null, banners: banners.map(toView) };
}

/** Who is asking for popups: the app, the city (the driver's home city, the city the rider is in), the driver's status. */
export interface PopupViewer {
  readonly app: typeof AppKind.PASSENGER | typeof AppKind.DRIVER;
  readonly cityId: string | null;
  readonly driverStatus?: DriverStatus;
}

/**
 * The live popups for [viewer], in the admin's order, then newest first. One for some cities is shown only inside
 * them (no known city = only the ones for every city); a driver popup for some statuses only to those drivers.
 */
export function pickPopups(rows: readonly PromoRow[], viewer: PopupViewer, now: Date): PopupView[] {
  const t = now.getTime();
  return rows
    .filter(
      (p) =>
        p.placement === PromoPlacement.POPUP &&
        p.app === viewer.app &&
        p.isActive &&
        p.startsAt.getTime() <= t &&
        (!p.endsAt || p.endsAt.getTime() > t) &&
        !!p.linkUrl &&
        !!p.buttonLabel &&
        (p.cityIds.length === 0 || (viewer.cityId !== null && p.cityIds.includes(viewer.cityId))) &&
        (viewer.app !== AppKind.DRIVER ||
          p.driverStatuses.length === 0 ||
          (viewer.driverStatus !== undefined && p.driverStatuses.includes(viewer.driverStatus))),
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || b.createdAt.getTime() - a.createdAt.getTime())
    .map((p) => ({ ...toView(p), linkUrl: p.linkUrl!, buttonLabel: p.buttonLabel! }));
}

/**
 * The picture's real type from its first bytes, or null when it is not a JPEG, PNG or WebP. The upload's declared
 * type is not trusted: the file is served publicly with the type stored here.
 */
export function sniffImageType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return 'image/png';
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
