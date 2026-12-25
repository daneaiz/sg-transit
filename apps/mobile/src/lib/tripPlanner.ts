import { distanceKm, type Point, type TripLeg, type TripPlan } from '@transport/shared';

export { lineColor } from '@transport/shared';

const MAX_PLANS = 8;

export function legLabel(leg: TripLeg): string {
  if (leg.mode === 'bus') return `Bus ${leg.service}`;
  if (leg.mode === 'mrt') return `${leg.service} line`;
  return `Walk ${leg.minutes} min`;
}

/** Where the first bus or train is boarded, by name: the nearest stop can be the one for the other direction. */
export function boardAt(plan: TripPlan): string | null {
  const name = plan.legs.find((l) => l.mode !== 'walk')?.stops[0]?.name;
  return name ? `Board at ${name}` : null;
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

/** Text colour on a line's own: white, as on station signs, unless the line is too light for it. */
export function chipText(fill: string): string {
  return 1.05 / (luminance(fill) + 0.05) >= 3 ? '#fff' : '#000';
}

/** The plans worth offering as trips: a walk-only plan has nothing to ride. */
export function offerablePlans(plans: TripPlan[]): TripPlan[] {
  return plans.filter((p) => p.legs.some((l) => l.mode !== 'walk')).slice(0, MAX_PLANS);
}

/** "12 new stops, 2 first rides", or null when nothing on the way is new. */
export function newOnTheWay(r: { newStops: number; firstRides: number }): string | null {
  const count = (n: number, noun: string) => (n > 0 ? [`${n} ${noun}${n === 1 ? '' : 's'}`] : []);
  return [...count(r.newStops, 'new stop'), ...count(r.firstRides, 'first ride')].join(', ') || null;
}

/** "45 min, 2 buses, 1 train". */
export function planSummary(plan: TripPlan): string {
  const rides = (mode: TripLeg['mode']) => plan.legs.filter((l) => l.mode === mode).length;
  const [buses, trains] = [rides('bus'), rides('mrt')];
  return [
    `${plan.minutes} min`,
    ...(buses ? [`${buses} bus${buses === 1 ? '' : 'es'}`] : []),
    ...(trains ? [`${trains} train${trains === 1 ? '' : 's'}`] : []),
  ].join(', ');
}

/** Whether plans searched from `lastOrigin` are out of date for someone now at `current`. */
export function shouldReplan(lastOrigin: Point | null, current: Point, thresholdKm = 0.3): boolean {
  return !lastOrigin || distanceKm(lastOrigin, current) > thresholdKm;
}
