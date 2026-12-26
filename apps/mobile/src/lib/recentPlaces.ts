import { distanceKm, type BusStop, type PlaceResult, type Point } from '@transport/shared';
import type { KeyValueStorage } from '../hooks/favouritesStore';

const KEY = 'recent-places';
/** How many show. */
export const RECENT_SHOWN = 3;

const same = (a: PlaceResult, b: PlaceResult) => a.building === b.building && a.address === b.address;

/** The places last picked as a destination, newest first, each once. */
export const withRecent = (list: PlaceResult[], place: PlaceResult): PlaceResult[] =>
  [place, ...list.filter((l) => !same(l, place))].slice(0, RECENT_SHOWN);

const isPlace = (x: unknown): x is PlaceResult => {
  const pl = x as PlaceResult | null;
  return typeof pl === 'object' && pl !== null && typeof pl.building === 'string' && typeof pl.address === 'string'
    && Number.isFinite(pl.lat) && Number.isFinite(pl.lng);
};

/** Keeps them on this phone. places is null until read. One that cannot be read starts empty: nothing dear is lost. */
export function createRecentStore(storage: KeyValueStorage) {
  let places: PlaceResult[] | null = null;
  let loading: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: PlaceResult[]) => {
    places = next;
    listeners.forEach((l) => l());
  };
  const save = (next: PlaceResult[]) => {
    set(next);
    return storage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  };
  const load = (): Promise<void> => {
    loading ??= storage.getItem(KEY).then((raw) => {
      const saved: unknown = raw ? JSON.parse(raw) : [];
      set(Array.isArray(saved) ? saved.filter(isPlace).slice(0, RECENT_SHOWN) : []);
    }).catch(() => set([]));
    return loading;
  };
  return {
    load,
    get: () => places,
    add: async (place: PlaceResult) => {
      await load();
      await save(withRecent(places ?? [], place));
    },
    clear: async () => {
      await load();
      await save([]);
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}

/** Closer than this, the rider is at the stop already. */
const AT_KM = 0.15;

/** The saved stops worth offering as a destination: not the one the trip starts at, nor one listed as recent. */
export const savedToOffer = (saved: BusStop[], from: Point | null, recent: PlaceResult[]): BusStop[] =>
  saved.filter((s) => !(from && distanceKm(s, from) < AT_KM) && !recent.some((r) => r.lat === s.lat && r.lng === s.lng));
