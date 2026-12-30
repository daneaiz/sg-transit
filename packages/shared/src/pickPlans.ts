import type { TripPlan } from "./types";

// Which of the trips found to offer.

export const MAX_PLANS = 8;
/** Trips this much slower than the fastest are not worth offering. */
export const MAX_EXTRA_MINUTES = 30;
/** A longer walk to the same buses must save more than this. */
const WORTH_WALKING_MINUTES = 5;

/** The buses and trains of a trip. */
export const rides = (plan: TripPlan) => plan.legs.filter((l) => l.mode !== "walk");
/** Trips on the same buses and trains are the same choice. */
export const choice = (plan: TripPlan) => rides(plan).map((l) => l.service).join(">");

/** The same buses can be caught at another stop. A later stop only looks faster, as the ride is shorter: walk less instead. */
const better = (a: TripPlan, b: TripPlan) => {
  if (Math.abs(a.minutes - b.minutes) > WORTH_WALKING_MINUTES || a.walkMinutes === b.walkMinutes) return a.minutes < b.minutes;
  return a.walkMinutes < b.walkMinutes;
};

/** The different choices among the plans, fastest first. Direct buses are the last to be cut. */
export function pickPlans(plans: TripPlan[]): TripPlan[] {
  const byChoice = new Map<string, TripPlan>();
  for (const plan of plans) {
    const key = choice(plan);
    const known = byChoice.get(key);
    if (key && (!known || better(plan, known))) byChoice.set(key, plan);
  }
  const faster = (a: TripPlan, b: TripPlan) => a.minutes - b.minutes;
  const all = [...byChoice.values()].sort(faster);
  const worthIt = all.filter((p) => p.minutes <= all[0].minutes + MAX_EXTRA_MINUTES);
  return worthIt
    .sort((a, b) => Number(a.changes > 0) - Number(b.changes > 0) || faster(a, b))
    .slice(0, MAX_PLANS)
    .sort(faster);
}
