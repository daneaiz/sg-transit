import { pointAtKm, type Fix } from "./tripProgress";
import type { ActiveTrip } from "./tripMachine";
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

/** A leg's travel time in the sample, in virtual seconds: its planned minutes. */
const travelSeconds = (leg: TripLeg) => Math.max(leg.minutes, 1) * 60;

/** Each leg's stretch of the sample, in virtual seconds: a pause at the boarding stop (vehicles only), then the travel. */
function stretches(plan: TripPlan) {
  let from = 0;
  return plan.legs.map((leg) => {
    const pause = leg.mode === "walk" ? 0 : BOARD_PAUSE_S;
    const travel = travelSeconds(leg);
    const stretch = { leg, from, pause, travel };
    from += pause + travel;
    return stretch;
  });
}

/** How long the whole sample lasts, in virtual seconds. */
export const sampleSeconds = (plan: TripPlan): number =>
  stretches(plan).reduce((sum, s) => sum + s.pause + s.travel, 0);

/** The ride's clock, in ms since the epoch: the sample's virtual time on a sample trip, else real time. */
export const rideClockNow = (trip: Pick<ActiveTrip, "sample" | "startedAt"> | null, realNow: number): number =>
  trip?.sample ? sampleTime(trip.startedAt, realNow) : realNow;

/**
 * Where the pretend phone is at virtual time virtualNow, following the trip's state rather than the clock alone, so a
 * sample reopened part way, or a rider slow to tap, is never stranded:
 * - a waiting vehicle leg stands still at its boarding stop for BOARD_PAUSE_S from waitSince (when the leg became
 *   current, or the app came back to the front), then sets off along its line at its planned speed
 *   (leg.km over leg.minutes);
 * - a riding vehicle leg is placed by the time since boarding (leg.startedAt), a walk by the time since it started;
 * - at the end of a leg's line it stands still there.
 * null while a train is between its first and last stations (underground), and when there is no current leg.
 */
export function sampleFixFor(trip: ActiveTrip, virtualNow: number, waitSince: number): Fix | null {
  const leg = trip.plan.legs[trip.leg], state = trip.legs[trip.leg];
  if (!leg || !state) return null;
  const since = (from: number) => (virtualNow - from) / 1000;
  const moved = state.status === "waiting"
    ? since(waitSince) - (leg.mode === "walk" ? 0 : BOARD_PAUSE_S)
    : since(state.startedAt ?? waitSince);
  const travel = travelSeconds(leg);
  const fix = (km: number, speed: number): Fix =>
    ({ ...pointAtKm(leg, km), accuracy: ACCURACY_M, speed, at: virtualNow });

  if (moved <= 0) return fix(0, 0);
  if (moved >= travel) return fix(leg.km, 0);
  if (leg.mode === "mrt") return null;
  return fix((moved / travel) * leg.km, (leg.km * 1000) / travel);
}
