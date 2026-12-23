import { pointAtKm, type Fix } from "./tripProgress";
import type { TripLeg, TripPlan } from "./types";

// The sample trip: a sped-up pretend ride along a plan, for trying the riding screen at home. Pure.
// It runs on a virtual clock: real time since the start, times the speed-up. The trip machine and the boarding
// gate are fed that virtual time too, so their time rules (a 10 s moving run, 60 s underground, "This is my
// stop" plausibility, walk minutes, 6 h expiry) play out as on a real ride, only faster.

/** How many times faster than real time a sample plays: the bundled sample (22 virtual minutes) takes about 2 real minutes. */
export const SPEED_UP = 12;
/** Virtual seconds spent still at a vehicle leg's boarding stop before it sets off, so the board button is seen locked. */
export const BOARD_PAUSE_S = 60;

const ACCURACY_M = 10;

/** The virtual time, in ms since the epoch, of a sample started at startedAt (real and virtual alike). */
export const sampleTime = (startedAt: number, realNow: number, speed = SPEED_UP): number =>
  startedAt + (realNow - startedAt) * speed;

/** Each leg's stretch of the sample, in virtual seconds: a pause at the boarding stop (vehicles only), then the travel. */
function stretches(plan: TripPlan) {
  let from = 0;
  return plan.legs.map((leg) => {
    const pause = leg.mode === "walk" ? 0 : BOARD_PAUSE_S;
    const travel = Math.max(leg.minutes, 1) * 60;
    const stretch = { leg, from, pause, travel };
    from += pause + travel;
    return stretch;
  });
}

/** How long the whole sample lasts, in virtual seconds. */
export const sampleSeconds = (plan: TripPlan): number =>
  stretches(plan).reduce((sum, s) => sum + s.pause + s.travel, 0);

/**
 * Where the pretend phone is at virtual time virtualNow. Legs play back to back: a vehicle leg waits still at its
 * boarding stop for BOARD_PAUSE_S, then moves along its line at its planned speed (leg.km over leg.minutes); a walk
 * leg moves at its planned pace. null while a train is between its first and last stations (underground).
 * After the end it stays still at the final stop.
 */
export function sampleFix(plan: TripPlan, startedAt: number, virtualNow: number): Fix | null {
  const all = stretches(plan);
  if (!all.length) return null;
  const fix = (leg: TripLeg, km: number, speed: number): Fix =>
    ({ ...pointAtKm(leg, km), accuracy: ACCURACY_M, speed, at: virtualNow });

  const elapsed = Math.max(0, (virtualNow - startedAt) / 1000);
  const current = all.find((s) => elapsed < s.from + s.pause + s.travel);
  if (!current) {
    const { leg } = all[all.length - 1];
    return fix(leg, leg.km, 0);
  }
  const { leg, from, pause, travel } = current;
  const moved = elapsed - from - pause;
  if (moved < 0) return fix(leg, 0, 0);
  if (leg.mode === "mrt" && moved > 0) return null;
  return fix(leg, (moved / travel) * leg.km, (leg.km * 1000) / travel);
}
