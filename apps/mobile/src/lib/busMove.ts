// How a bus on a map moves between two updates of where it is. Distances in km along its way, times in ms.

/** Where a bus was last said to be, when that came in, and how fast it needs to go to be on time. */
export type Report = { km: number; at: number; perMs: number };

/** Goes on this long without a new place: a little longer than they usually take to come. Then it may be standing still. */
export const HOLD_MS = 35_000;
/** How long it takes to make up about two thirds of being behind. */
const LAG_MS = 5_000;
/** 60 km/h. */
const MOST_PER_MS = 60 / 3_600_000;
/** Said to be this much further back than before: another bus, not a small error. */
const BACK_KM = 0.1;

export function reportOf(km: number, endKm: number, at: number, eta: number): Report {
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
