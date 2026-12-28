import { bearing, distanceKm, type Point } from "./geo";
import { roadBetween } from "./roads";
import type { TripLeg, TripStop } from "./types";

// Where a rider is on a bus or MRT leg, and whether they have boarded it.
// Every km here is measured from the leg's start, on the same scale as TripStop.km.

/** speed: m/s. at: ms since the epoch. */
export type Fix = { lat: number; lng: number; accuracy: number; speed: number | null; at: number };

const MAX_ACCURACY_M = 50;
const MAX_FIX_AGE_MS = 30_000;

export const isGoodFix = (f: Fix, now: number) => f.accuracy <= MAX_ACCURACY_M && now - f.at < MAX_FIX_AGE_MS;

type Segment = { a: Point; b: Point; from: number; to: number };

/**
 * The leg's line as segments, straight from stop to stop on a ride, scaled so that together they measure leg.km. Repeated points are dropped.
 * None when the line or the leg has no length to measure.
 */
function segments(leg: TripLeg): Segment[] {
  if (leg.ride) {
    // From stop to stop, on the stops' own km. Stops at the same km or place leave nothing to measure.
    return leg.stops.slice(1).map((b, i) => ({ a: leg.stops[i], b, from: leg.stops[i].km, to: b.km }))
      .filter((s) => s.to > s.from && distanceKm(s.a, s.b) > 0);
  }
  const points = leg.line.map(([lat, lng]) => ({ lat, lng }));
  const parts = points.slice(1).map((b, i) => ({ a: points[i], b, length: distanceKm(points[i], b) }))
    .filter((p) => p.length > 0);
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  if (!(leg.km > 0) || !(total > 0)) return [];
  const scale = leg.km / total;
  let from = 0;
  return parts.map(({ a, b, length }) => {
    const segment = { a, b, from, to: from + length * scale };
    from = segment.to;
    return segment;
  });
}

/** slack: how far off it still counts as on the ride. onRoad: it follows the road, not straight from stop to stop. */
type RoadSegment = Segment & { slack: number; onRoad: boolean };
const roadsOf = new WeakMap<TripLeg, RoadSegment[]>();

/** A ride's line along the roads it takes, on the stops' own km. Straight from stop to stop where the road is not known. */
function roadSegments(leg: TripLeg): RoadSegment[] {
  const known = roadsOf.get(leg);
  if (known) return known;
  const all = leg.stops.slice(1).flatMap((to, i): RoadSegment[] => {
    const from = leg.stops[i];
    const gap = to.km - from.km;
    if (!(gap > 0)) return [];
    const road = roadBetween(from.code, to.code);
    const points = road ?? [from, to];
    const parts = points.slice(1).map((b, j) => ({ a: points[j], b, length: distanceKm(points[j], b) })).filter((s) => s.length > 0);
    const scale = gap / parts.reduce((sum, s) => sum + s.length, 0);
    let km = from.km;
    return parts.map(({ a, b, length }) => {
      const start = km;
      km += length * scale;
      return { a, b, from: start, to: km, slack: rideSlack(gap), onRoad: road !== null };
    });
  });
  roadsOf.set(leg, all);
  return all;
}

/** The leg's line as it is on the map, and as the rider is followed along it. */
const drawn = (leg: TripLeg): Segment[] => (leg.ride ? roadSegments(leg) : segments(leg));

/** t: 0 at the segment's start, 1 at its end. */
const between = ({ a, b }: Segment, t: number): Point =>
  ({ lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t });

/** The nearest point to p on s, kept between fromKm and toKm. squash: cos(latitude), as longitude degrees are shorter. */
function nearestOn(s: Segment, p: Point, squash: number, fromKm = -Infinity, toKm = Infinity) {
  const dx = (s.b.lng - s.a.lng) * squash, dy = s.b.lat - s.a.lat;
  const t = ((p.lng - s.a.lng) * squash * dx + (p.lat - s.a.lat) * dy) / (dx * dx + dy * dy);
  const length = s.to - s.from;
  const clamped = Math.min(Math.max(t, 0, (fromKm - s.from) / length), 1, (toKm - s.from) / length);
  return { km: s.from + clamped * length, distance: distanceKm(p, between(s, clamped)) };
}

// A stretch of line passes a fix if it comes within 50 m of it, or nearly as close as the nearest stretch does.
const PASS_KM = 0.05;
const PASS_MARGIN_KM = 0.03;

/**
 * The point on the line nearest p: its km, and its distance from p in km. Only looks from 0.2 km behind fromKm to aheadKm ahead, and
 * takes the first stretch there that passes p, so that a line passing the same place twice does not jump
 * to the later pass.
 */
export function snapOnLine(leg: TripLeg, p: Point, fromKm: number, aheadKm = 3): { km: number; distance: number } {
  return snapOn(drawn(leg), p, fromKm, aheadKm);
}

function snapOn(line: Segment[], p: Point, fromKm: number, aheadKm: number): { km: number; distance: number } {
  const start = Math.max(0, fromKm - 0.2), end = fromKm + aheadKm;
  const squash = Math.cos(p.lat * Math.PI / 180);
  // The nearest point to p on each segment in the window, in line order.
  const nearest = line.filter((s) => s.to >= start && s.from <= end)
    .map((s) => nearestOn(s, p, squash, start, end));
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
  return { km: best, distance: bestDistance };
}

/** The km of the point on the line nearest p, as snapOnLine finds it. */
export const snapKm = (leg: TripLeg, p: Point, fromKm: number): number => snapOnLine(leg, p, fromKm).km;

/**
 * How far from a ride's line, in km, still counts as on the route. The line cuts corners the road does not,
 * more so where stops are far apart.
 */
const rideSlack = (gapKm: number) => Math.min(Math.max(0.15, gapKm / 4), 2);

/**
 * How far along a ride p is, looking as snapOnLine does, or null when it is not on the route. Goes by the road, and by the straight
 * line between stops where the bus is not on the road it was thought to take.
 */
export function rideKm(leg: TripLeg, p: Point, fromKm: number, aheadKm: number): number | null {
  const road = roadSegments(leg), straight = segments(leg);
  const onRoad = snapOn(road, p, fromKm, aheadKm);
  if (onRoad.distance <= (holding(road, onRoad.km)?.slack ?? -1)) return onRoad.km;
  const s = snapOn(straight, p, fromKm, aheadKm);
  const at = holding(straight, s.km);
  return at && s.distance <= rideSlack(at.to - at.from) ? s.km : null;
}

/** Whether p lies on the leg's line (within 50 m, or a ride's slack) somewhere past its start. Searches the whole line. */
function onLineAhead(leg: TripLeg, p: Point): boolean {
  const squash = Math.cos(p.lat * Math.PI / 180);
  return segments(leg).some((s) => {
    const n = nearestOn(s, p, squash);
    return n.distance <= (leg.ride ? rideSlack(s.to - s.from) : PASS_KM) && n.km > 0;
  });
}

/** The point of the whole line nearest p. on: p is close enough to some part of the line to be riding it. */
export function nearestOnLine(leg: TripLeg, p: Point): { km: number; distance: number; on: boolean } {
  const squash = Math.cos(p.lat * Math.PI / 180);
  const best = { km: 0, distance: Infinity, on: false };
  for (const s of segments(leg)) {
    const n = nearestOn(s, p, squash);
    if (n.distance <= (leg.ride ? rideSlack(s.to - s.from) : PASS_KM)) best.on = true;
    if (n.distance < best.distance) Object.assign(best, n);
  }
  return best;
}

/** How far a bus may be from the road it takes. */
const ROAD_SLACK_KM = 0.15;
/** How much further off the line than its nearest stretch another pass may be, to be the one a bus is on. */
const SAME_ROAD_KM = 0.05;
/** Nearer than this along the line, two stretches are one pass, such as both sides of a corner. */
const ONE_PASS_KM = 0.3;

/**
 * How far along a ride's way a bus at p is, in km from its start. guessKm: about how far it still has to go by the time it
 * takes, which tells apart two passes of one road. null when the bus is off its way, or could not cover what is left in that time.
 */
export function busKm(leg: TripLeg, p: Point, guessKm: number): number | null {
  const squash = Math.cos(p.lat * Math.PI / 180);
  const line = roadSegments(leg);
  const near = line.map((s) => ({ ...nearestOn(s, p, squash), slack: s.onRoad ? ROAD_SLACK_KM : s.slack })).filter((n) => n.distance <= n.slack)
    .sort((a, b) => a.distance - b.distance);
  const passes: typeof near = [];
  for (const n of near) {
    if (n.distance > near[0].distance + SAME_ROAD_KM) break;
    if (passes.every((o) => Math.abs(o.km - n.km) > ONE_PASS_KM)) passes.push(n);
  }
  const off = (km: number) => Math.abs(leg.km - km - guessKm);
  const best = passes.reduce<(typeof near)[number] | null>((a, b) => (a && off(a.km) <= off(b.km) ? a : b), null);
  return !best || leg.km - best.km > guessKm * 4 + 1 ? null : best.km;
}

/** What is left of a ride's way for a bus at p, which is at km along it: from there along the roads it takes, to the last stop. */
export function wayFrom(leg: TripLeg, p: Point, km: number): Point[] {
  const line = roadSegments(leg);
  // A bus is seldom right on the line: joins it a little ahead, not straight from the side.
  const join = km + distanceKm(p, pointAtKm(leg, km)) * 2;
  const way = [p];
  const add = (to: Point) => {
    const last = way[way.length - 1];
    if (to.lat !== last.lat || to.lng !== last.lng) way.push({ lat: to.lat, lng: to.lng });
  };
  for (const s of line) {
    if (s.to <= join) continue;
    add(s.from < join ? between(s, (join - s.from) / (s.to - s.from)) : s.a);
    add(s.b);
  }
  add(leg.stops[leg.stops.length - 1]);
  return way;
}

/** What is left of the way of a bus at p, or null when that is not known, as busKm tells. */
export function wayAlong(leg: TripLeg, p: Point, guessKm: number): Point[] | null {
  const km = busKm(leg, p, guessKm);
  return km === null ? null : wayFrom(leg, p, km);
}

/** The segment holding km; where two meet, the one leading onwards. */
const holding = <S extends Segment>(line: S[], km: number): S | undefined => line.find((s) => km < s.to) ?? line[line.length - 1];

export function pointAtKm(leg: TripLeg, km: number): Point {
  const s = holding(drawn(leg), km);
  if (!s) {
    const [lat, lng] = leg.line[0] ?? [leg.stops[0].lat, leg.stops[0].lng];
    return { lat, lng };
  }
  return between(s, Math.min(Math.max((km - s.from) / (s.to - s.from), 0), 1));
}

/** The leg's whole line, for a map: along the roads on a ride. */
export function legLine(leg: TripLeg): Point[] {
  const all = leg.ride ? roadSegments(leg) : [];
  return all.length > 0 ? [...all.map((s) => s.a), all[all.length - 1].b] : leg.line.map(([lat, lng]) => ({ lat, lng }));
}

/** Where a stop goes on the leg's line on a map. A ride's stops lie on the road, not beside it. */
export const stopOnLine = (leg: TripLeg, stop: TripStop): Point => (leg.ride ? pointAtKm(leg, stop.km) : stop);

/** The leg's line from its start to km. */
export function lineUntil(leg: TripLeg, km: number): Point[] {
  const done = drawn(leg).filter((s) => s.from < km);
  if (done.length === 0) return [];
  return [...done.map((s) => s.a), pointAtKm(leg, km)];
}

/** Compass direction of the line at km: 0 is north, 90 east. */
export function bearingAt(leg: TripLeg, km: number): number {
  const s = holding(drawn(leg), km);
  return s ? bearing(s.a, s.b) : 0;
}

/** The last stop reached by km, allowing 30 m short of it. */
export function indexAtKm(leg: TripLeg, km: number): number {
  return leg.stops.reduce((last, stop, i) => (stop.km <= km + 0.03 ? i : last), 0);
}

/** A place on a leg the rider was known to be, in km from its start, and when. */
export type Known = { km: number; at: number };

/** How far along the leg the timetable puts the rider, going on from where they were last known to be. */
export function timeKm(leg: TripLeg, last: Known, now: number): number {
  const share = Math.max(now - last.at, 0) / (Math.max(leg.minutes, 1) * 60_000);
  return Math.min(last.km + share * leg.km, leg.km);
}

/** Where the timetable puts the rider. Never the alighting stop. */
export function timeIndex(leg: TripLeg, last: Known, now: number): number {
  return Math.min(indexAtKm(leg, timeKm(leg, last, now)), Math.max(leg.stops.length - 2, 0));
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
  /** Every good fix of the current moving run lay on the leg's line, past its start. */
  movingOnLine?: boolean;
  evidence?: { kind: "moving" | "underground"; at: number };
  /**
   * When good fixes had shown over 10 km/h for 30 s without evidence: the rider may board, but without evidence.
   * Kept once set.
   */
  movingUnprovenAt?: number;
  /** When the first fix came that was too rough to be good but fits being at the station. A good fix starts it over. */
  roughSince?: number;
  /**
   * The rider has been at the train's station, or on its line past it: by one good fix, or by 10 s of rough ones,
   * as below ground. Not evidence by itself, as it is no reason to end a walk there. Kept once set.
   */
  inStation?: boolean;
};

const BOARDING_RADIUS_KM = { bus: 0.1, mrt: 0.2 };
const MOVING_SPEED = 10 / 3.6; // m/s
const MOVING_MS = 10_000;
const UNPROVEN_MS = 30_000;
const LOST_MS = 60_000;
const NEAR_TO_LOST_MS = 300_000;
/** Below ground a phone goes by Wi-Fi and masts, hundreds of metres out. Rougher than this says nothing. */
const ROUGH_FIX_M = 1000;
const IN_STATION_MS = 10_000;

/**
 * Feed every location update, and clock ticks with f = null, until evidence appears. A moving run is evidence
 * when it started near the boarding stop, or when every good fix of it lay on the leg's line past the stop (the
 * phone was locked at the stop and woke on board).
 */
export function boardingStep(s: BoardingState, leg: TripLeg, f: Fix | null, now: number): BoardingState {
  if (s.evidence) return s;
  const boarding = leg.stops[0];
  const radius = BOARDING_RADIUS_KM[leg.mode === "bus" ? "bus" : "mrt"];
  const { lastGood, nearAt } = s;

  if (!f || !isGoodFix(f, now)) {
    // Location disappearing soon after being at the station means the train has gone underground.
    const underground = leg.mode === "mrt" && lastGood && nearAt !== undefined
      && now - lastGood.at >= LOST_MS && lastGood.at - nearAt <= NEAR_TO_LOST_MS;
    if (underground) return { ...s, evidence: { kind: "underground", at: lastGood.at } };
    const roughlyThere = leg.mode === "mrt" && f && now - f.at < MAX_FIX_AGE_MS && f.accuracy <= ROUGH_FIX_M
      && distanceKm(f, boarding) <= radius + f.accuracy / 1000;
    if (!roughlyThere || s.inStation) return s;
    const roughSince = s.roughSince ?? f.at;
    return { ...s, roughSince, ...(f.at - roughSince >= IN_STATION_MS && { inStation: true }) };
  }
  if (lastGood && f.at <= lastGood.at) return s;

  const next: BoardingState = { ...s, lastGood: f };
  delete next.roughSince;
  if (distanceKm(f, boarding) <= radius) next.nearAt = f.at;
  if (leg.mode === "mrt" && (next.nearAt === f.at || onLineAhead(leg, f))) next.inStation = true;

  // Phones report a speed they do not know as null or a negative number.
  const speed = f.speed !== null && f.speed >= 0 ? f.speed
    : lastGood ? distanceKm(lastGood, f) * 1000 / ((f.at - lastGood.at) / 1000) : 0;
  // Speed counts as sustained only while good fixes keep arriving.
  const gap = lastGood !== undefined && f.at - lastGood.at >= MAX_FIX_AGE_MS;

  if (speed <= MOVING_SPEED || gap) {
    delete next.movingSince;
    delete next.movingFrom;
    delete next.movingOnLine;
  }
  if (speed <= MOVING_SPEED) return next;

  next.movingOnLine = (next.movingSince === undefined || next.movingOnLine === true) && onLineAhead(leg, f);
  next.movingSince ??= f.at;
  next.movingFrom ??= { lat: f.lat, lng: f.lng };
  const moved = f.at - next.movingSince;
  if (moved >= MOVING_MS && (distanceKm(next.movingFrom, boarding) <= radius || next.movingOnLine)) {
    next.evidence = { kind: "moving", at: next.movingSince };
  } else if (moved >= UNPROVEN_MS) {
    next.movingUnprovenAt ??= f.at;
  }
  return next;
}
