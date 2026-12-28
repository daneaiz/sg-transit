import { busKm, distanceKm, MIN_PER_KM, type NextBus, type Point, type TripLeg } from '@transport/shared';

// A bus that has just left the stop. LTA no longer lists it there, but does at the stops ahead, with where it is.

/** How long it stays on the map after it left. */
export const LEFT_MS = 60_000;
/** A bus is followed through a stop at least this far on, so that it does not pass that too in the meantime. */
const AHEAD_KM = 1;
/** Not further on than this, when the map opens, to have left within the last minute. */
const JUST_KM = 0.2;
/** Nearer to the stop it may still be standing there. */
const AWAY_KM = 0.03;
/** Further from where it should be than this, it is another bus. */
const OTHER_KM = 0.6;
/** Nearer to the next bus than this, it is that one. */
const SAME_KM = 0.05;

/** How far a bus gets in a time. */
const kmIn = (ms: number) => ms / 60_000 / MIN_PER_KM;

/** The stop to ask about a bus once it has left the first stop of the leg. */
export function stopAhead(leg: TripLeg): string {
  // The last stop has no times for buses that end there.
  const between = leg.stops.slice(1, -1);
  return (between.find((s) => s.km >= AHEAD_KM) ?? between[between.length - 1] ?? leg.stops[leg.stops.length - 1]).code;
}

/**
 * Whether the first bus of a stop's times has left, by when it was due and when the first one is due now: ms since the epoch, null
 * for none. Its own time moves about half a minute between updates.
 */
export function hasLeft(before: number | null, next: number | null, now: number): boolean {
  // Long overdue: the app was away, and it left a while ago.
  if (before === null || before - now > LEFT_MS || now - before > 3 * LEFT_MS) return false;
  return next === null || next - before > 60_000;
}

/** Where a bus is past the stop, in km along the leg. */
export type LeftBus = Point & { km: number };

const past = (buses: NextBus[], leg: TripLeg, next: Point | null, expectedKm: number): LeftBus[] => buses.flatMap(({ lat, lng }) => {
  if (lat === undefined || lng === undefined || (next && distanceKm(next, { lat, lng }) < SAME_KM)) return [];
  const km = busKm(leg, { lat, lng }, Math.max(leg.km - expectedKm, 0));
  return km === null ? [] : [{ lat, lng, km }];
});

/** The bus that left `ago` ms ago, among those on their way to the stop ahead. next: where the next bus to the stop is, which is not it. */
export function findLeft(buses: NextBus[], leg: TripLeg, next: Point | null, ago: number): LeftBus | null {
  const expected = kmIn(ago);
  const near = past(buses, leg, next, expected).filter((b) => Math.abs(b.km - expected) <= OTHER_KM);
  // The one furthest back may still be coming to the stop.
  return near.reduce<LeftBus | null>((a, b) => (a && a.km >= b.km ? a : b), null);
}

/** About how long ago, in ms, a bus left that is only just past the stop. null when there is none. */
export function leftAgo(buses: NextBus[], leg: TripLeg, next: Point | null): number | null {
  const just = past(buses, leg, next, 0).filter((b) => b.km >= AWAY_KM && b.km <= JUST_KM);
  return just.length > 0 ? Math.min(...just.map((b) => b.km)) * MIN_PER_KM * 60_000 : null;
}
