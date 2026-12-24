import { distanceKm, planReward, theme, type Collection, type Point, type TripLeg, type TripPlan } from '@transport/shared';

export { lineColor } from '@transport/shared';

const MAX_PLANS = 3;

export function legLabel(leg: TripLeg): string {
  if (leg.mode === 'bus') return `Bus ${leg.service}`;
  if (leg.mode === 'mrt') return `${leg.service} line`;
  return `Walk ${leg.minutes} min`;
}

/** How far a ride goes: "12 stops" or "1 station", the one to get off at included. */
export function legStops(leg: TripLeg): string {
  const count = leg.stops.length - 1;
  return `${count} ${leg.mode === 'bus' ? 'stop' : 'station'}${count === 1 ? '' : 's'}`;
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Text colour for a chip filled with `fill`: white or black, whichever contrasts more. */
export function chipText(fill: string): string {
  const l = luminance(fill);
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#fff' : '#000';
}

/** The plans worth offering as trips: a walk-only plan has nothing to ride. */
export function offerablePlans(plans: TripPlan[]): TripPlan[] {
  return plans.filter((p) => p.legs.some((l) => l.mode !== 'walk')).slice(0, MAX_PLANS);
}

/** "12 new stops · 2 first rides", or null when nothing on the way is new. */
export function newOnTheWay(r: { newStops: number; firstRides: number }): string | null {
  const count = (n: number, noun: string) => (n > 0 ? [`${n} ${noun}${n === 1 ? '' : 's'}`] : []);
  return [...count(r.newStops, 'new stop'), ...count(r.firstRides, 'first ride')].join(' · ') || null;
}

/** Index of the plan that earns the most, or null when there is no single best. */
export function mostPoints(plans: TripPlan[], c: Collection): number | null {
  const points = plans.map((p) => planReward(p, c).points);
  const best = Math.max(...points);
  return plans.length > 1 && points.filter((n) => n === best).length === 1 ? points.indexOf(best) : null;
}

/** Whether plans searched from `lastOrigin` are out of date for someone now at `current`. */
export function shouldReplan(lastOrigin: Point | null, current: Point, thresholdKm = 0.3): boolean {
  return !lastOrigin || distanceKm(lastOrigin, current) > thresholdKm;
}
