import { distanceKm, type Point, type TripLeg, type TripPlan } from '@transport/shared';

export { lineColor } from '@transport/shared';

const MAX_PLANS = 3;

export function legLabel(leg: TripLeg): string {
  if (leg.mode === 'bus') return `Bus ${leg.service}`;
  if (leg.mode === 'mrt') return `${leg.service} line`;
  return `Walk ${leg.minutes} min`;
}

/** The plans worth offering as trips: a walk-only plan has nothing to ride. */
export function offerablePlans(plans: TripPlan[]): TripPlan[] {
  return plans.filter((p) => p.legs.some((l) => l.mode !== 'walk')).slice(0, MAX_PLANS);
}

/** Whether plans searched from `lastOrigin` are out of date for someone now at `current`. */
export function shouldReplan(lastOrigin: Point | null, current: Point, thresholdKm = 0.3): boolean {
  return !lastOrigin || distanceKm(lastOrigin, current) > thresholdKm;
}
