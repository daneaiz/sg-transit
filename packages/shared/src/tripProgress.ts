import { distanceKm, type Point } from "./geo";
import type { TripLeg } from "./types";

// Where a rider is on a bus or MRT leg, and whether they have boarded it.
// Every km here is measured from the leg's start, on the same scale as TripStop.km.

/** speed: m/s. at: ms since the epoch. */
export type Fix = { lat: number; lng: number; accuracy: number; speed: number | null; at: number };

const MAX_ACCURACY_M = 50;
const MAX_FIX_AGE_MS = 30_000;

export const isGoodFix = (f: Fix, now: number) => f.accuracy <= MAX_ACCURACY_M && now - f.at < MAX_FIX_AGE_MS;

type Segment = { a: Point; b: Point; from: number; to: number };

/** The leg's line as segments, scaled so that together they measure leg.km. Repeated points are dropped. */
function segments(leg: TripLeg): Segment[] {
  const points = leg.line.map(([lat, lng]) => ({ lat, lng }));
  const parts = points.slice(1).map((b, i) => ({ a: points[i], b, length: distanceKm(points[i], b) }))
    .filter((p) => p.length > 0);
  const scale = leg.km / parts.reduce((sum, p) => sum + p.length, 0);
  let from = 0;
  return parts.map(({ a, b, length }) => {
    const segment = { a, b, from, to: from + length * scale };
    from = segment.to;
    return segment;
  });
}

/** t: 0 at the segment's start, 1 at its end. */
const between = ({ a, b }: Segment, t: number): Point =>
  ({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });

// A stretch of line passes a fix if it comes within 50 m of it, or nearly as close as the nearest stretch does.
const PASS_KM = 0.05;
const PASS_MARGIN_KM = 0.03;

/**
 * The km of the point on the line nearest p. Only looks from 0.2 km behind fromKm to 3 km ahead, and
 * takes the first stretch there that passes p, so that a line passing the same place twice does not jump
 * to the later pass.
 */
export function snapKm(leg: TripLeg, p: Point, fromKm: number): number {
  const start = Math.max(0, fromKm - 0.2), end = fromKm + 3;
  // Degrees of longitude are shorter than degrees of latitude.
  const squash = Math.cos(p.lat * Math.PI / 180);
  // The nearest point to p on each segment in the window, in line order.
  const nearest = segments(leg).filter((s) => s.to >= start && s.from <= end).map((s) => {
    const dx = (s.b.lng - s.a.lng) * squash, dy = s.b.lat - s.a.lat;
    const t = ((p.lng - s.a.lng) * squash * dx + (p.lat - s.a.lat) * dy) / (dx * dx + dy * dy);
    const length = s.to - s.from;
    const clamped = Math.min(Math.max(t, 0, (start - s.from) / length), 1, (end - s.from) / length);
    return { km: s.from + clamped * length, distance: distanceKm(p, between(s, clamped)) };
  });
  const limit = Math.max(PASS_KM, Math.min(...nearest.map((n) => n.distance)) + PASS_MARGIN_KM);

  let best = fromKm, bestDistance = Infinity;
  for (const n of nearest) {
    // The line has passed p and moved away again: anything further on is a later pass.
    if (bestDistance <= limit && n.distance > limit) break;
    if (n.distance < bestDistance) {
      best = n.km;
      bestDistance = n.distance;
    }
  }
  return best;
}

/** The segment holding km; where two meet, the one leading onwards. */
function segmentAt(leg: TripLeg, km: number): Segment | undefined {
  const all = segments(leg);
  return all.find((s) => km < s.to) ?? all[all.length - 1];
}

export function pointAtKm(leg: TripLeg, km: number): Point {
  const s = segmentAt(leg, km);
  if (!s) return { lat: leg.line[0][0], lng: leg.line[0][1] };
  return between(s, Math.min(Math.max((km - s.from) / (s.to - s.from), 0), 1));
}

/** Compass direction of the line at km: 0 is north, 90 east. */
export function bearingAt(leg: TripLeg, km: number): number {
  const s = segmentAt(leg, km);
  if (!s) return 0;
  const rad = Math.PI / 180;
  const latA = s.a.lat * rad, latB = s.b.lat * rad, dLng = (s.b.lng - s.a.lng) * rad;
  const y = Math.sin(dLng) * Math.cos(latB);
  const x = Math.cos(latA) * Math.sin(latB) - Math.sin(latA) * Math.cos(latB) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** The last stop reached by km, allowing 30 m short of it. */
export function indexAtKm(leg: TripLeg, km: number): number {
  return leg.stops.reduce((last, stop, i) => (stop.km <= km + 0.03 ? i : last), 0);
}

/** Where the timetable puts the rider. Never the alighting stop. */
export function timeIndex(leg: TripLeg, boardedAt: number, now: number): number {
  const elapsed = (now - boardedAt) / (Math.max(leg.minutes, 1) * 60_000);
  return Math.min(indexAtKm(leg, elapsed * leg.km), Math.max(leg.stops.length - 2, 0));
}

/** Whether "I'm at the next stop" may move on from current. */
export function canAdvance(current: number, timeIdx: number, lastIndex: number): boolean {
  return current < lastIndex && current + 1 - timeIdx <= 2;
}

export function nearEnd(leg: TripLeg, f: Fix): boolean {
  return distanceKm(f, leg.stops[leg.stops.length - 1]) <= 0.1;
}

export type BoardingState = {
  movingSince?: number;
  movingFrom?: { lat: number; lng: number };
  lastGood?: Fix;
  /** When the last good fix near the boarding station was taken. */
  nearAt?: number;
  evidence?: { kind: "moving" | "underground"; at: number };
};

const BOARDING_RADIUS_KM = { bus: 0.1, mrt: 0.2 };
const MOVING_SPEED = 10 / 3.6; // m/s
const MOVING_MS = 10_000;
const LOST_MS = 60_000;
const NEAR_TO_LOST_MS = 300_000;

/** Feed every location update, and clock ticks with f = null, until evidence appears. */
export function boardingStep(s: BoardingState, leg: TripLeg, f: Fix | null, now: number): BoardingState {
  if (s.evidence) return s;
  const boarding = leg.stops[0];
  const radius = BOARDING_RADIUS_KM[leg.mode === "bus" ? "bus" : "mrt"];
  const { lastGood, nearAt } = s;

  if (!f || !isGoodFix(f, now)) {
    // Location disappearing soon after being at the station means the train has gone underground.
    const underground = leg.mode === "mrt" && lastGood && nearAt !== undefined
      && now - lastGood.at >= LOST_MS && lastGood.at - nearAt <= NEAR_TO_LOST_MS;
    return underground ? { ...s, evidence: { kind: "underground", at: lastGood.at } } : s;
  }
  if (lastGood && f.at <= lastGood.at) return s;

  const next: BoardingState = { ...s, lastGood: f };
  if (distanceKm(f, boarding) <= radius) next.nearAt = f.at;

  // Phones report a speed they do not know as null or a negative number.
  const speed = f.speed !== null && f.speed >= 0 ? f.speed
    : lastGood ? distanceKm(lastGood, f) * 1000 / ((f.at - lastGood.at) / 1000) : 0;
  // Speed counts as sustained only while good fixes keep arriving.
  const gap = lastGood !== undefined && f.at - lastGood.at >= MAX_FIX_AGE_MS;

  if (speed <= MOVING_SPEED || gap) {
    delete next.movingSince;
    delete next.movingFrom;
  }
  if (speed <= MOVING_SPEED) return next;

  next.movingSince ??= f.at;
  next.movingFrom ??= { lat: f.lat, lng: f.lng };
  if (f.at - next.movingSince >= MOVING_MS && distanceKm(next.movingFrom, boarding) <= radius) {
    next.evidence = { kind: "moving", at: next.movingSince };
  }
  return next;
}
