import { etaLabel, findRoute, type NextBus, type ServiceRow, type TripLeg } from '@transport/shared';
import { hasLeft } from './leftBus';

// Which bus the rider of a trip can catch: the next one there once they have walked to the stop.

const MINUTE = 60_000;
/** A bus this much too early still counts: people can walk faster than planned. */
const SLACK_MS = MINUTE;
/** A bus's time moves about half a minute between updates. */
const DRIFT_MS = MINUTE / 2;

const due = (bus: NextBus) => Date.parse(bus.eta);

/** How long the rest of a walk takes, in ms, for a rider this far along it. */
export const walkLeft = (leg: TripLeg, km: number): number =>
  leg.minutes * MINUTE * (leg.km > 0 ? Math.min(Math.max(1 - km / leg.km, 0), 1) : 1);

/**
 * The first bus still to come that the rider can be at the stop for, walkMs from now, or null when none of those listed is.
 * shown: when the one shown now is due, or null. An earlier one is taken only with no need to hurry, so that two do not take turns.
 */
export function busToCatch(next: NextBus[], now: number, walkMs: number, shown: number | null): NextBus | null {
  const coming = next.filter((b) => etaLabel(b.eta, now) !== null);
  if (walkMs <= 0) return coming[0] ?? null;
  const slack = (b: NextBus) => (shown === null || due(b) >= shown - DRIFT_MS ? SLACK_MS : 0);
  return coming.find((b) => due(b) >= now + walkMs - slack(b)) ?? null;
}

/** Whether the bus due at `bus` is another one than the one that was due at `before`. Both in ms since the epoch. next: all that are listed. */
export function otherBus(before: number, bus: number, next: NextBus[], now: number): boolean {
  const off = (eta: number) => Math.abs(eta - before);
  return hasLeft(before, bus, now) || next.some((b) => off(due(b)) < off(bus));
}

/** The times of the leg's bus, in the direction it is ridden. */
export function rowFor(rows: ServiceRow[], leg: TripLeg): ServiceRow | undefined {
  const mine = rows.filter((r) => r.service === leg.service);
  const way = findRoute(leg.service, leg.stops[0].code, leg.stops[leg.stops.length - 1].code);
  return mine.find((r) => way && r.destination && way.route.stops.lastIndexOf(r.destination) > way.from) ?? mine[0];
}
