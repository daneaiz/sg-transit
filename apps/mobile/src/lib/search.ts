import { searchStops, stops } from '@transport/shared';
import type { BusStop } from '@transport/shared';

export const MIN_PLACE_QUERY = 2;
export const MAX_PLACE_QUERY = 80;

/** Matches the limits of the /api/onemap/search route. */
export function shouldSearchPlaces(q: string): boolean {
  const n = q.trim().length;
  return n >= MIN_PLACE_QUERY && n <= MAX_PLACE_QUERY;
}

export function localStopResults(q: string): BusStop[] {
  return searchStops(stops, q, 8);
}

/** Only the most recently issued request (and not an invalidated one) is current. */
export function createRequestGate() {
  let latest = 0;
  return {
    next(): () => boolean {
      const id = ++latest;
      return () => id === latest;
    },
    invalidate() {
      latest++;
    },
  };
}
