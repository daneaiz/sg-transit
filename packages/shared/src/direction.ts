import { busRoutes, stops } from "./data";
import { bearing, distanceKm } from "./geo";
import { ridePlan } from "./ride";
import { isGoodFix, nearestOnLine, type Fix } from "./tripProgress";
import type { TripLeg, TripPlan } from "./types";

// Whether a rider is catching the bus the wrong way: waiting at the stop across the road, or already riding off.

const byCode = new Map(stops.map((s) => [s.code, s]));

/** How far away the stop for the other direction can be. */
const ACROSS_KM = 0.25;
/** Lines more than this many degrees apart lead opposite ways. */
const OPPOSED = 100;
/** A bus that reaches the boarding stop within this many stops is not going the other way yet. */
const TURNS_BACK_STOPS = 3;

const angleBetween = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/**
 * The same bus going the other way, as a ride from the nearest stop where it does. A loop has one route that passes
 * both sides of the road, so sides are told apart by where the bus heads next, not by route. null when there is none.
 */
export function otherWay(leg: TripLeg): TripPlan | null {
  if (leg.mode !== "bus" || leg.stops.length < 2) return null;
  const [start, next] = leg.stops;
  const heading = bearing(start, next);
  let best: { code: string; end: string; distance: number } | null = null;
  for (const { stops: codes } of busRoutes[leg.service] ?? []) {
    codes.slice(0, -1).forEach((code, i) => {
      const at = byCode.get(code), then = byCode.get(codes[i + 1]);
      if (!at || !then || code === start.code) return;
      const distance = distanceKm(start, at);
      if (distance > ACROSS_KM || (best && distance >= best.distance)) return;
      if (angleBetween(bearing(at, then), heading) <= OPPOSED) return;
      if (codes.slice(i + 1, i + 1 + TURNS_BACK_STOPS).includes(start.code)) return;
      best = { code, end: codes[codes.length - 1], distance };
    });
  }
  const found = best as { code: string; end: string } | null;
  return found && ridePlan(leg.service, found.code, found.end);
}

export type DirectionState = {
  /** Waiting nearer the stop across the road than the boarding stop. */
  wrongSide?: boolean;
  /** Riding away along the other direction's route. */
  wrongWay?: boolean;
  /** Since when fixes have been nearer the other stop. */
  sideAt?: number;
  /** The first fix of a run along the other route: kept while wrongWay, as when the bus was surely under way. */
  away?: { at: number; km: number };
  /** Has been near the boarding stop. */
  near?: boolean;
  /** Has been seen riding the right way: nothing later on this leg is a wrong turn. */
  right?: boolean;
};

const MOVING_SPEED = 10 / 3.6; // m/s
const SIDE_ACCURACY_M = 25;
const SIDE_KM = 0.04;
const SIDE_MARGIN_M = 15;
const SIDE_HOLD_MS = 3000;
/** This far along the other route, and off the right one, is no longer a bad fix at the stop. */
const AWAY_KM = 0.25;
const AWAY_HOLD_MS = 4000;
const AWAY_MOVED_KM = 0.05;
/** Back within this of the right route: the rider has turned round. */
const BACK_KM = 0.15;
const RIGHT_KM = 0.3;
/** Quicker than any bus round a loop. */
const LOOP_MIN_PER_KM = 1;

/** Feed every location update of a leg, starting from {}. boardedAt: undefined while waiting. */
export function directionStep(s: DirectionState, leg: TripLeg, f: Fix, now: number, boardedAt?: number): DirectionState {
  if (s.right || !isGoodFix(f, now)) return s;
  const other = otherWay(leg)?.legs[0];
  if (!other) return s;

  const toStart = distanceKm(f, leg.stops[0]), toOther = distanceKm(f, other.stops[0]);
  const next: DirectionState = { ...s };
  if (toStart <= ACROSS_KM) next.near = true;
  const moving = f.speed !== null && f.speed > MOVING_SPEED;

  // Waiting.
  if (boardedAt !== undefined || moving || toStart <= toOther || toOther > 2 * SIDE_KM) {
    delete next.sideAt;
    delete next.wrongSide;
  } else if (f.accuracy <= SIDE_ACCURACY_M && toOther <= SIDE_KM
    && (toStart - toOther) * 1000 >= Math.max(SIDE_MARGIN_M, f.accuracy)) {
    next.sideAt ??= f.at;
    if (f.at - next.sideAt >= SIDE_HOLD_MS) next.wrongSide = true;
  }

  // Riding. A ride round a loop comes back past the other stop: its line counts only until there.
  const back = leg.ride ? leg.stops.findIndex((stop) => stop.code === other.stops[0].code) : -1;
  const own = nearestOnLine(back > 0 ? { ...leg, stops: leg.stops.slice(0, back + 1) } : leg, f);
  const theirs = nearestOnLine(other, f);
  // Where the two lines run together, being on one proves nothing.
  if (moving && own.on && own.km >= RIGHT_KM && !theirs.on) return { right: true };

  // Long enough on board to have come round the loop with the phone locked: no telling which way.
  const cameRound = back > 0 && boardedAt !== undefined && f.at - boardedAt >= leg.stops[back].km * LOOP_MIN_PER_KM * 60_000;
  const started = boardedAt !== undefined || next.near === true;
  if (s.wrongWay) {
    if (own.distance <= BACK_KM) {
      delete next.wrongWay;
      delete next.away;
    }
  } else if (started && !cameRound && !own.on && own.distance >= AWAY_KM && theirs.on && theirs.km >= AWAY_KM) {
    next.away ??= { at: f.at, km: theirs.km };
    const ms = f.at - next.away.at, km = theirs.km - next.away.km;
    if (ms >= AWAY_HOLD_MS) {
      // Slower than a bus: on foot, or in traffic. Judge afresh from here.
      if (km * 1000 / (ms / 1000) <= MOVING_SPEED) next.away = { at: f.at, km: theirs.km };
      else if (km >= AWAY_MOVED_KM) next.wrongWay = true;
    }
  } else {
    delete next.away;
  }
  return next;
}
