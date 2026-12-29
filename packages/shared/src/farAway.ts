import { isGoodFix, nearestOnLine, type Fix } from "./tripProgress";
import type { ActiveTrip } from "./tripMachine";

// Whether the rider is somewhere else altogether: the trip was left running and the phone went another way.

export type FarState = {
  /** How far from the nearest part of the trip, in km, once that is sure. */
  km?: number;
  /** The first and the latest of a run of fixes far away. */
  since?: number;
  at?: number;
  /** The rider has seen it and goes on with the trip. Lasts until they are back at it. */
  quiet?: boolean;
};

/** Further than any way round on foot, a diversion on a bus, or a fix from below ground. */
const FAR_KM = { walk: 0.5, bus: 1, mrt: 2 };
/** Back within this share of it is back, so that the edge does not flicker. */
const BACK = 0.8;
/** One stray fix proves nothing. */
const HOLD_MS = 10_000;
/** Fixes further apart than this, as when the phone was locked, are not one run. */
const GAP_MS = 30_000;

/** Feed every location update of a trip, starting from {}. Any part of the trip counts as at it, done or still to come. */
export function farStep(s: FarState, t: ActiveTrip, f: Fix, now: number): FarState {
  if (!isGoodFix(f, now)) return s;
  // A ride's line cuts across where stops are far apart: on says how much room to leave there.
  const km = Math.min(...t.plan.legs.map((leg) => nearestOnLine(leg, f)).map((n) => (n.on ? 0 : n.distance)));
  const limit = FAR_KM[t.legs[t.leg].status === "riding" ? t.plan.legs[t.leg].mode : "walk"];
  if (s.km !== undefined) return km < limit * BACK ? {} : { ...s, km };
  if (km < limit) return s.since === undefined ? s : {};
  const since = s.since === undefined || f.at - s.at! > GAP_MS ? f.at : s.since;
  return f.at - since >= HOLD_MS ? { km } : { since, at: f.at };
}
