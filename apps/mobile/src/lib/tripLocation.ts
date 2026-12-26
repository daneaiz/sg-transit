import type { Fix } from '@transport/shared';
import type { LocationObject } from 'expo-location';

export type LocationState = 'unknown' | 'ask' | 'granted' | 'denied' | 'imprecise';

/** What the phone says about location permission. ios: present on iOS only. */
export type LocationPermission = {
  status: string; canAskAgain: boolean; ios?: { accuracy: 'full' | 'reduced' };
};

/** A worse fix than this means only an approximate position is shared. */
const IMPRECISE_M = 1000;
/** How long fixes must stay that poor before location counts as imprecise, where the phone cannot say. */
const IMPRECISE_MS = 30_000;

/**
 * coarseForMs: how long fixes have been worse than 1 km, or null. iOS says whether Precise Location is off;
 * elsewhere only fixes that stay that poor for 30 s count, as the first fix after starting is often coarse.
 */
export function permissionState(p: LocationPermission | null, coarseForMs: number | null): LocationState {
  if (!p) return 'unknown';
  if (p.status === 'granted') {
    const imprecise = p.ios ? p.ios.accuracy === 'reduced' : coarseForMs !== null && coarseForMs >= IMPRECISE_MS;
    return imprecise ? 'imprecise' : 'granted';
  }
  return p.status !== 'denied' && p.canAskAgain ? 'ask' : 'denied';
}

/** Since when fixes have been worse than 1 km, given the previous answer and the latest fix; null if not. */
export const coarseSince = (since: number | null, f: Fix): number | null =>
  f.accuracy > IMPRECISE_M ? (since ?? f.at) : null;

/** A fix this old is where the phone was, not where it is. */
const OLD_MS = 10_000;
/** Good enough to tell one side of a road from the other, more or less. */
const CLOSE_M = 30;

/** Whether a new fix should replace the best so far. Among close ones the latest wins, as the rider may be moving. */
export const isBetterFix = (best: Pick<Fix, 'accuracy'> | null, f: Fix, now: number): boolean =>
  now - f.at < OLD_MS && f.accuracy <= Math.max(best?.accuracy ?? Infinity, CLOSE_M) && f.accuracy <= IMPRECISE_M;

/** For this long, where the phone was still tells more than a rougher position now. */
const KEEP_MS = 60_000;

/** The closest position found so far, while it is recent enough to go by; otherwise null. */
export const stillGood = <F extends Pick<Fix, 'at'>>(last: F | null, now: number): F | null =>
  last && now - last.at < KEEP_MS ? last : null;

/** Which to go by when a quick position comes in: it can be hundreds of metres out, so a closer recent one stays. */
export const quickOrLast = <F extends Fix>(last: F | null, quick: F, now: number): F => {
  const kept = stillGood(last, now);
  return kept && !isBetterFix(kept, quick, now) ? kept : quick;
};

const UNREADABLE: LocationPermission = { status: 'denied', canAskAgain: false };

/** Reads the permission; a read that fails counts as denied, so the trip screen is never stuck waiting. */
export function readPermission<P extends LocationPermission>(read: () => Promise<P>): Promise<P | LocationPermission> {
  return read().catch(() => UNREADABLE);
}

/** heading: the GPS course in degrees from north, or null when the phone does not know it. */
export type TripFix = Fix & { heading: number | null };

export function toFix({ coords, timestamp }: LocationObject): TripFix {
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    // No accuracy, or a negative one, means the phone does not know: never a good fix.
    accuracy: coords.accuracy === null || coords.accuracy < 0 ? Infinity : coords.accuracy,
    speed: coords.speed === null || coords.speed < 0 ? null : coords.speed,
    at: timestamp,
    heading: coords.heading === null || coords.heading < 0 ? null : coords.heading,
  };
}
