import { distanceKm, findStop, stops as allStops, type BusStop, type PlaceResult, type Point } from '@transport/shared';
import type { KeyValueStorage } from '../hooks/favouritesStore';
import { placeDetail, placeName, stopAsPlace } from './search';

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
export function createRecentStore(storage: KeyValueStorage, key: string) {
  let places: PlaceResult[] | null = null;
  let loading: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: PlaceResult[]) => {
    places = next;
    listeners.forEach((l) => l());
  };
  const save = (next: PlaceResult[]) => {
    set(next);
    return storage.setItem(key, JSON.stringify(next)).catch(() => {});
  };
  const load = (): Promise<void> => {
    loading ??= storage.getItem(key).then((raw) => {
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

/** The bus stop kept as a place by stopAsPlace; undefined when it is no longer one. */
export const stopOf = (pl: PlaceResult): BusStop | undefined => findStop(allStops, pl.address.slice(0, 5));

/** Saved stops to look up, without those listed as recent. Nearest first, once it is known where the rider is. */
export function savedNearest(stops: BusStop[], from: Point | null, recent: PlaceResult[]): { stop: BusStop; km: number | null }[] {
  return stops.filter((s) => !recent.some((r) => stopOf(r)?.code === s.code))
    .map((stop) => ({ stop, km: from ? distanceKm(stop, from) : null }))
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
}

/** Closer than this, a trip there makes no sense. */
const CLOSE_KM = 0.3;

/** Whether two ends are too close for a trip. Not while either is unknown. */
export const tooClose = (a: Point | null, b: Point | null): boolean => a !== null && b !== null && distanceKm(a, b) < CLOSE_KM;

export type Offer = {
  key: string;
  name: string;
  detail: string;
  place: PlaceResult;
  /** How far it is from where the trip starts: null while that is not known. */
  km: number | null;
  /** Too close to go to. */
  close: boolean;
};

/** Saved places and stops to offer as a destination, without those listed as recent. Farthest first, once the start is known: what is near makes a very short trip. */
export function savedToOffer(places: PlaceResult[], stops: BusStop[], from: Point | null, recent: PlaceResult[]): Offer[] {
  const measured = (o: Omit<Offer, 'km' | 'close'>): Offer => {
    const km = from ? distanceKm(o.place, from) : null;
    return { ...o, km, close: tooClose(o.place, from) };
  };
  const all = [
    ...places.filter((pl) => !recent.some((r) => same(r, pl)))
      .map((pl) => measured({ key: `p:${pl.building}|${pl.address}`, name: placeName(pl), detail: placeDetail(pl), place: pl })),
    ...stops.filter((s) => !recent.some((r) => r.lat === s.lat && r.lng === s.lng))
      .map((s) => measured({ key: `s:${s.code}`, name: s.name, detail: `Stop ${s.code}, ${s.road}`, place: stopAsPlace(s) })),
  ];
  return all.sort((a, b) => (b.km ?? 0) - (a.km ?? 0));
}
