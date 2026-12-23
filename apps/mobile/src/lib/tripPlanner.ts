import { distanceKm, theme, type Point, type TripLeg, type TripPlan } from '@transport/shared';

export { lineColor } from '@transport/shared';

const MAX_PLANS = 3;

export function legLabel(leg: TripLeg): string {
  if (leg.mode === 'bus') return `Bus ${leg.service}`;
  if (leg.mode === 'mrt') return `${leg.service} line`;
  return `Walk ${leg.minutes} min`;
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text colour for a chip filled with `fill`: white or dark ink, whichever contrasts more. */
export function chipText(fill: string): string {
  const l = luminance(fill);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#fff' : theme.light.ink;
}

/** The plans worth offering as trips: a walk-only plan has nothing to ride. */
export function offerablePlans(plans: TripPlan[]): TripPlan[] {
  return plans.filter((p) => p.legs.some((l) => l.mode !== 'walk')).slice(0, MAX_PLANS);
}

/** Whether plans searched from `lastOrigin` are out of date for someone now at `current`. */
export function shouldReplan(lastOrigin: Point | null, current: Point, thresholdKm = 0.3): boolean {
  return !lastOrigin || distanceKm(lastOrigin, current) > thresholdKm;
}
