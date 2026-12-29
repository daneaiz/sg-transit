import { busRoutes, distanceKm, findStop, formatKm, stops, type BusStop, type PlaceResult, type Point, type TripPlan } from '@transport/shared';
import { dayPassed } from './leaveTime';
import { placeName } from './search';

// What the Saved tab holds besides stops: buses, trips and places to visit.

/** One direction of a service: `end` is the code of its last stop. `stop`: where it was saved from. */
export type SavedBus = { service: string; end: string; stop: string };
/**
 * from: null for wherever the phone is. leaveAt: null for any day. plan: how it went when saved, without the lines on
 * the map; the buses are looked up afresh when it is opened.
 */
export type SavedTrip = { from: PlaceResult | null; to: PlaceResult; leaveAt: number | null; plan: TripPlan };
/** visited, by: how the rider got there: by finishing a trip, or so they say. */
export type SavedPlace = { place: PlaceResult; visited?: { at: number; by: 'trip' | 'you' } };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
export const isPlace = (x: unknown): x is PlaceResult =>
  isObject(x) && typeof x.building === 'string' && typeof x.address === 'string' && Number.isFinite(x.lat) && Number.isFinite(x.lng);
export const isSavedBus = (x: unknown): x is SavedBus =>
  isObject(x) && typeof x.service === 'string' && typeof x.end === 'string' && typeof x.stop === 'string';
export const isSavedTrip = (x: unknown): x is SavedTrip =>
  isObject(x) && isPlace(x.to) && (x.from === null || isPlace(x.from)) && (x.leaveAt === null || Number.isFinite(x.leaveAt))
  && isObject(x.plan) && Array.isArray(x.plan.legs);
export const isSavedPlace = (x: unknown): x is SavedPlace =>
  isObject(x) && isPlace(x.place)
  && (x.visited === undefined || (isObject(x.visited) && Number.isFinite(x.visited.at) && (x.visited.by === 'trip' || x.visited.by === 'you')));

export const placeKey = (pl: PlaceResult) => `${pl.building}|${pl.address}`;
export const busKey = (b: SavedBus) => `${b.service}|${b.end}`;
export const tripKey = (t: Pick<SavedTrip, 'from' | 'to'>) => `${t.from ? placeKey(t.from) : ''}>${placeKey(t.to)}`;

/** Takes out what has the item's key, or adds the item first. */
export const toggled = <T>(list: T[], item: T, key: (x: T) => string): T[] =>
  (list.some((x) => key(x) === key(item)) ? list.filter((x) => key(x) !== key(item)) : [item, ...list]);

/** Puts back what was just taken out. */
export const restored = <T>(list: T[], item: T, index: number, key: (x: T) => string): T[] =>
  (list.some((x) => key(x) === key(item)) ? list : [...list.slice(0, index), item, ...list.slice(index)]);

export const newTrip = (from: PlaceResult | null, to: PlaceResult, leaveAt: number | null, plan: TripPlan): SavedTrip =>
  ({ from, to, leaveAt, plan: { ...plan, legs: plan.legs.map(({ other: _, ...l }) => ({ ...l, line: [] })) } });

/** The trips with a day to come, soonest first, and the rest. One whose day has passed can be taken any day. */
export function byDay(trips: SavedTrip[], now: number): { coming: SavedTrip[]; anyDay: SavedTrip[] } {
  const isComing = (t: SavedTrip) => t.leaveAt !== null && !dayPassed(t.leaveAt, now);
  return {
    coming: trips.filter(isComing).sort((a, b) => a.leaveAt! - b.leaveAt!),
    anyDay: trips.filter((t) => !isComing(t)),
  };
}

/** Where to catch a saved bus: the closest stop on its way, or the one it was saved from when that is not known. */
export function whereToCatch(bus: SavedBus, from: Point | null): { stop: BusStop; km?: number } | null {
  const saved = findStop(stops, bus.stop);
  if (!from) return saved ? { stop: saved } : null;
  // Not the last stop, where everyone gets off.
  const codes = (busRoutes[bus.service] ?? []).filter((r) => r.stops.at(-1) === bus.end).flatMap((r) => r.stops.slice(0, -1));
  const near = codes.reduce<{ stop: BusStop; km: number } | null>((best, code) => {
    const stop = findStop(stops, code);
    if (!stop) return best;
    const km = distanceKm(from, stop);
    return best && best.km <= km ? best : { stop, km };
  }, null);
  return near ?? (saved ? { stop: saved, km: distanceKm(from, saved) } : null);
}

/** Further than anyone would walk for a bus. */
const TOO_FAR_KM = 1;

/** Whether a bus's stop is too far to catch it. Not known without the rider's location. */
export const tooFar = (at: ReturnType<typeof whereToCatch>) => at?.km !== undefined && at.km > TOO_FAR_KM;

/** The line under a saved bus: its stop and how far that is, or that it is too far. */
export function catchLine(at: ReturnType<typeof whereToCatch>): string {
  if (!at) return 'Stop not found';
  if (at.km === undefined) return at.stop.name;
  return `${tooFar(at) ? 'Bus stop too far away' : at.stop.name}, ${formatKm(at.km)}`;
}

/** How far from a place its trip may end: planned to the nearest stop, or to another door. */
const THERE_KM = 1;

const ledTo = (pl: PlaceResult, trip: { to: string; end: Point }) =>
  placeName(pl) === trip.to && distanceKm(pl, trip.end) < THERE_KM;

/** Marks the saved place that a finished trip led to. One been to already keeps its first date, unless only ticked. */
export function visitedByTrip(places: SavedPlace[], trip: { to: string; end: Point }, at: number): SavedPlace[] {
  const hit = (p: SavedPlace) => p.visited?.by !== 'trip' && ledTo(p.place, trip);
  return places.some(hit) ? places.map((p) => (hit(p) ? { ...p, visited: { at, by: 'trip' } } : p)) : places;
}

/** Takes out a trip planned for today, once it has been made. One for any day, or another, stays. */
export function withoutMade(trips: SavedTrip[], trip: { to: string; end: Point }, now: number): SavedTrip[] {
  const made = (t: SavedTrip) => t.leaveAt !== null && !dayPassed(t.leaveAt, now) && dayPassed(t.leaveAt, now + 86_400_000) && ledTo(t.to, trip);
  return trips.some(made) ? trips.filter((t) => !made(t)) : trips;
}

/** Ticks a place, or takes the rider's own tick off again. */
export const ticked = (places: SavedPlace[], key: string, at: number): SavedPlace[] =>
  places.map((p) => {
    if (placeKey(p.place) !== key || p.visited?.by === 'trip') return p;
    return p.visited ? { place: p.place } : { ...p, visited: { at, by: 'you' } };
  });

/** Still to visit, in the order saved, then been to, latest first. */
export function byVisit(places: SavedPlace[]): { toVisit: SavedPlace[]; been: SavedPlace[] } {
  return {
    toVisit: places.filter((p) => !p.visited),
    been: places.filter((p) => p.visited).sort((a, b) => b.visited!.at - a.visited!.at),
  };
}
