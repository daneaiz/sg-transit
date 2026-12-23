import type { TripLeg, TripPlan } from '@transport/shared';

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
