import { VehicleKind } from '../../generated/prisma/enums.js';
import type { RedisService } from '../../core/redis/redis.service.js';
import { cellAt } from '../geo/h3.util.js';
import { DRIVER_H3_RES, DriverLocationService } from './driver-location.service.js';

const pickup = { lat: 11.0183, lng: 76.9725 };

/** Just the Redis calls `nearby` makes: SUNION of the ring's cell sets, MGET of fixes and busy flags, the prune script. */
function fakeRedis() {
  const sets = new Map<string, Set<string>>();
  const strings = new Map<string, string>();
  const calls = { mget: 0, get: 0, exists: 0, pruned: [] as string[] };
  const redis = {
    sunion: async (...keys: string[]) => [...new Set(keys.flatMap((k) => [...(sets.get(k) ?? [])]))],
    mget: async (...keys: string[]) => {
      calls.mget++;
      return keys.map((k) => strings.get(k) ?? null);
    },
    get: async (k: string) => {
      calls.get++;
      return strings.get(k) ?? null;
    },
    exists: async () => {
      calls.exists++;
      return 0;
    },
    eval: async (_script: string, nKeys: number, ...args: string[]) => {
      calls.pruned.push(...args.slice(nKeys));
      return 0;
    },
  };
  const put = (id: string, at: { lat: number; lng: number }, opts: { heading?: number; busy?: boolean; alive?: boolean } = {}) => {
    const key = `h3:drv:${VehicleKind.BIKE}:${cellAt(at.lat, at.lng, DRIVER_H3_RES)}`;
    sets.set(key, (sets.get(key) ?? new Set()).add(id));
    if (opts.alive !== false) strings.set(`driver:alive:${id}`, `${at.lat},${at.lng},1700000000000${opts.heading == null ? '' : `,${opts.heading}`}`);
    if (opts.busy) strings.set(`driver:busy:${id}`, 'trip-1');
  };
  return { redis: redis as unknown as RedisService, put, calls };
}

describe('DriverLocationService.nearby (one read per ring, SD-2)', () => {
  it('reads a ring at once: free drivers nearest first with their heading, busy ones left out, gone ones pruned', async () => {
    const { redis, put, calls } = fakeRedis();
    put('near', { lat: pickup.lat + 0.001, lng: pickup.lng }, { heading: 90 });
    put('nearer', { lat: pickup.lat + 0.0002, lng: pickup.lng });
    put('busy', { lat: pickup.lat + 0.0003, lng: pickup.lng }, { busy: true });
    put('ghost', { lat: pickup.lat + 0.0004, lng: pickup.lng }, { alive: false });
    put('far', { lat: pickup.lat + 0.03, lng: pickup.lng });

    const found = await new DriverLocationService(redis).nearby({ kind: VehicleKind.BIKE, ...pickup, radiusKm: 2, limit: 10 });

    expect(found.map((d) => d.driverId)).toEqual(['nearer', 'near']);
    expect(found.find((d) => d.driverId === 'near')?.heading).toBe(90);
    expect(found.find((d) => d.driverId === 'nearer')?.heading).toBeNull();
    expect(calls.pruned).toEqual(['ghost']);
    // No call per driver: only MGETs (fixes + busy flags) for each ring walked.
    expect(calls.get).toBe(0);
    expect(calls.exists).toBe(0);
    expect(calls.mget).toBeGreaterThan(0);
  });

  it('stops after the ring where enough drivers were found', async () => {
    const { redis, put, calls } = fakeRedis();
    put('here', pickup);
    put('further', { lat: pickup.lat + 0.02, lng: pickup.lng });
    const found = await new DriverLocationService(redis).nearby({ kind: VehicleKind.BIKE, ...pickup, radiusKm: 3, limit: 1 });
    expect(found.map((d) => d.driverId)).toEqual(['here']);
    expect(calls.mget).toBe(2);
  });
});
