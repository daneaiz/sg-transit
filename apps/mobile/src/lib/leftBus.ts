import { busKm, distanceKm, MIN_PER_KM, type NextBus, type Point, type TripLeg } from '@transport/shared';

// A bus that has just left the stop. LTA no longer lists it there, but does at the stops ahead, with where it is.

/** It stays on the map until it is this far past the stop. */
export const GONE_KM = 1;
/** Not seen for this long, it is given up. */
export const LOST_MS = 60_000;
/** Nor is it one that just left after this long, such as when it broke down. */
export const MOST_MS = 10 * 60_000;
/** A bus is followed through a stop at least this far on, so that it does not pass that too in the meantime. */
const AHEAD_KM = 1.5;
/** The first bus is due within this when it leaves. */
const DUE_MS = 60_000;
/** Nearer to the stop it may still be standing there. */
const AWAY_KM = 0.03;
/** Further from where it should be than this, it is another bus. */
const OTHER_KM = 0.6;
/** Further back than it was before by this, it is another bus, not a small error. */
const BACK_KM = 0.1;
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
  if (before === null || before - now > DUE_MS || now - before > 3 * DUE_MS) return false;
  return next === null || next - before > 60_000;
}

/** Where a bus is past the stop, in km along the leg. */
export type LeftBus = Point & { km: number };

const past = (buses: NextBus[], leg: TripLeg, next: Point | null, expectedKm: number): LeftBus[] => buses.flatMap(({ lat, lng }) => {
  if (lat === undefined || lng === undefined || (next && distanceKm(next, { lat, lng }) < SAME_KM)) return [];
  const km = busKm(leg, { lat, lng }, Math.max(leg.km - expectedKm, 0));
  return km === null ? [] : [{ lat, lng, km }];
});

const furthest = (buses: LeftBus[]) => buses.reduce<LeftBus | null>((a, b) => (a && a.km >= b.km ? a : b), null);

/**
 * The bus that left `ago` ms ago, among those on their way to the stop ahead. next: where the next bus to the stop is, which is not
 * it. beforeKm: how far the one that left before it was, which it has not caught up with.
 */
export function findLeft(buses: NextBus[], leg: TripLeg, next: Point | null, ago: number, beforeKm = Infinity): LeftBus | null {
  const expected = kmIn(ago);
  // The one furthest back may still be coming to the stop.
  return furthest(past(buses, leg, next, expected).filter((b) => Math.abs(b.km - expected) <= OTHER_KM && b.km < beforeKm - BACK_KM));
}

/** The same bus again, `ago` ms after it was at `was`. It may have stood still since. */
export function followLeft(buses: NextBus[], leg: TripLeg, next: Point | null, was: LeftBus, ago: number): LeftBus | null {
  const most = was.km + kmIn(ago) + OTHER_KM;
  const off = (b: LeftBus) => Math.abs(b.km - was.km);
  return past(buses, leg, next, was.km).filter((b) => b.km >= was.km - BACK_KM && b.km <= most)
    .reduce<LeftBus | null>((a, b) => (a && off(a) <= off(b) ? a : b), null);
}

/** The last bus to have left when the map opens, not yet too far. null when there is none. */
export function justLeft(buses: NextBus[], leg: TripLeg, next: Point | null): LeftBus | null {
  return past(buses, leg, next, 0).filter((b) => b.km >= AWAY_KM && b.km < GONE_KM)
    .reduce<LeftBus | null>((a, b) => (a && a.km <= b.km ? a : b), null);
}

/** About how long ago, in ms, a bus left that is this far past the stop. */
export const agoOf = (km: number) => km * MIN_PER_KM * 60_000;
