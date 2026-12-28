// How a bus on a map moves between two updates of where it is. Distances in km along its way, times in ms.

/** Where a bus was last said to be, when it was there, and how fast it needs to go to be on time. */
export type Report = { km: number; at: number; perMs: number };

/**
 * How long ago a bus was at its place, when that comes in. LTA's places reach a stop about 40 seconds after the bus is due there, by
 * the middle one of 20 buses watched on 2026-12-28. Less than that, as it is better a little behind than ahead.
 */
export const LATE_MS = 30_000;
/** Goes on this long after it was at a place: a little longer than a new one usually takes to come. Then it may be standing still. */
export const HOLD_MS = LATE_MS + 35_000;
/** How long it takes to make up about two thirds of being behind. */
const LAG_MS = 5_000;
/** 60 km/h. */
const MOST_PER_MS = 60 / 3_600_000;
/** Said to be this much further back than before: another bus, not a small error. */
const BACK_KM = 0.1;

/** came: when the place came in. */
export function reportOf(km: number, endKm: number, came: number, eta: number): Report {
  const at = came - LATE_MS;
  const left = Math.max(endKm - km, 0);
  return { km, at, perMs: eta > at ? Math.min(left / (eta - at), MOST_PER_MS) : MOST_PER_MS };
}

/** Whether a new report goes on from the one before. */
export const goesOn = (before: Report, next: Report) => next.km >= before.km - BACK_KM;

/** Where the bus should be by now. Never past the stop. */
export const guessAt = (r: Report, endKm: number, now: number) =>
  Math.min(r.km + r.perMs * Math.min(Math.max(now - r.at, 0), HOLD_MS), Math.max(endKm, r.km));

/** The next place to show it, closing in on the guess. Waits when it is ahead: a bus does not go backwards. */
export const creep = (shownKm: number, guessKm: number, ms: number) =>
  Math.max(shownKm, guessKm + (shownKm - guessKm) * Math.exp(-ms / LAG_MS));
