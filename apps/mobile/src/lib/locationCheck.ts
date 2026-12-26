import { distanceKm, nearestStops, stops, type BusStop, type Fix, type Point } from '@transport/shared';

/** Closer than this, the nearest stop is the right one, more or less. */
const SURE_M = 30;
/** Further out than this, both the stop and the address can be wrong. */
const ROUGH_M = 100;

/** A position, and how many metres out it may be. */
export type Located = Point & { accuracy: number };

export const isRough = (accuracy: number): boolean => !(accuracy <= ROUGH_M);

const FEWEST = 10;
const MOST = 20;

/** The stops anywhere the phone may be, closest to the middle first: ten at least, and not more than can be looked through. */
export function stopsWithin(at: Located): BusStop[] {
  const near = nearestStops(stops, at, MOST);
  return near.filter((s, i) => i < FEWEST || s.km * 1000 <= at.accuracy);
}

const metres = (m: number) => (m < 1000 ? `${Math.max(1, Math.round(m))} m` : `${(m / 1000).toFixed(1)} km`);

/** How sure the phone is of a position: "Within 12 m". */
export const withinLabel = (accuracy: number): string => (Number.isFinite(accuracy) ? `Within ${metres(accuracy)}` : 'Not sure at all');

/** How old a position is: "just now", "20 s ago", "3 min ago". */
export function agoLabel(at: number, now: number): string {
  const s = Math.max(0, Math.floor((now - at) / 1000));
  return s < 10 ? 'just now' : s < 60 ? `${s} s ago` : `${Math.floor(s / 60)} min ago`;
}

/** What the accuracy means for the rider. */
export function sureness(accuracy: number): string {
  if (accuracy <= SURE_M) return 'Your phone is sure of this spot.';
  if (accuracy <= ROUGH_M) return 'Close, but the stop across the road could show instead.';
  return "Your phone isn't sure where it is. Turning Wi-Fi on or stepping outside helps.";
}

/** How far the phone is now from what the app last went by. */
export const apartLabel = (now: Point, used: Point): string => `${metres(distanceKm(now, used) * 1000)} apart`;

/** The position to look an address up for: the same one until the phone has really moved, as it never holds quite still. */
export const addressSpot = (last: Point | null, at: Point | null | undefined): Point | null =>
  !at ? null : last && distanceKm(last, at) * 1000 <= 25 ? last : at;

export type UsedFix = Pick<Fix, 'lat' | 'lng' | 'accuracy' | 'at'>;
