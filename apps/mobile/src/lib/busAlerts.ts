import { alertWalk, distanceKm, dueNow, OTHER_BUS_MS, WALK_KM_PER_MINUTE, type NextBus, type Point } from '@transport/shared';

// Buses the rider asked to be told about: each just once, by the server, which has the id.

export type BusAlert = {
  id: string; stop: string; service: string; /** The stop its route ends at, when that is known. */ to?: string;
  /** When it is due, in ms since the epoch, and how many minutes on foot the rider was from the stop: 0 for at it. */
  eta: number; walk: number;
};

type Bus = Pick<BusAlert, 'stop' | 'service' | 'to'>;

export const alertKey = (b: Bus): string => [b.stop, b.service, b.to ?? ''].join('|');

export function isBusAlert(x: unknown): x is BusAlert {
  if (typeof x !== 'object' || x === null) return false;
  const { id, stop, service, to, eta, walk } = x as Record<string, unknown>;
  return [id, stop, service].every((s) => typeof s === 'string') && (to === undefined || typeof to === 'string')
    && typeof eta === 'number' && typeof walk === 'number';
}

/** The rider has been told by the time the bus is this near. */
const TOLD_MS = 90_000;
export const isOver = (a: BusAlert, now: number): boolean => a.eta - now < TOLD_MS;

/** A change smaller than this is not worth keeping. */
const MOVED_MS = 30_000;

/** The alert with the time its bus is due by now, or itself when that is much the same or not known. */
export function keptUp(a: BusAlert, next: NextBus[]): BusAlert {
  const at = dueNow(next, a.eta);
  const by = at === null ? 0 : Math.abs(at - a.eta);
  return at !== null && by >= MOVED_MS && by <= OTHER_BUS_MS ? { ...a, eta: at } : a;
}

/** Streets go around things. */
const DETOUR = 1.3;
/** Nobody walks this far to a bus, and the footpaths take a while to look through. */
export const WALKABLE_KM = 3;

/** How long the walk to the stop is, in minutes, 0 when it does not matter. km: along the footpaths, when that is known. */
export function walkTo(me: Point | null, stop: Point | undefined, km?: number): number {
  if (!me || !stop) return 0;
  return alertWalk(Math.ceil((km ?? distanceKm(me, stop) * DETOUR) / WALK_KM_PER_MINUTE));
}
