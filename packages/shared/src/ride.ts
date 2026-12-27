import { busRoutes, stops } from "./data";
import { legAward, type Collection } from "./quest";
import type { BusRoute, TripLeg, TripPlan, TripStop } from "./types";

// "Just ride": a bus taken with no destination, as a trip with one leg to the end of the route.

/** Minutes a km, stops included: about 17 km/h. */
export const MIN_PER_KM = 3.5;

const byCode = new Map(stops.map((s) => [s.code, s]));

/**
 * The direction of the service that calls at the stop and goes on from there, and where along it the stop is.
 * destination: the code of the last stop, when known, tells directions apart. null when nothing leads on.
 */
export function findRoute(service: string, stop: string, destination?: string): { route: BusRoute; from: number } | null {
  const options = (busRoutes[service] ?? [])
    .map((route) => ({ route, from: route.stops.indexOf(stop) }))
    .filter((o) => o.from >= 0 && o.from < o.route.stops.length - 1);
  const exact = options.find((o) => destination !== undefined && o.route.stops.lastIndexOf(destination) > o.from);
  // A bus ending here is not the one setting off the other way.
  return exact ?? (destination === stop ? null : options[0] ?? null);
}

/** Where the bus has been before it reaches the stop, from the start of its route. Empty where it starts. */
export function stopsBefore(service: string, stop: string, destination?: string): { code: string; name: string }[] {
  const found = findRoute(service, stop, destination);
  if (!found) return [];
  return found.route.stops.slice(0, found.from).flatMap((code) => {
    const s = byCode.get(code);
    return s ? [{ code, name: s.name }] : [];
  });
}

/** The stops of a route from one to another, both included, with their km from the first. */
const stopsOf = (route: BusRoute, from: number, to: number): TripStop[] => route.stops.slice(from, to + 1).flatMap((code, i) => {
  const s = byCode.get(code);
  // To the nearest 10 m: subtracting leaves long decimals.
  return s ? [{ code, name: s.name, lat: s.lat, lng: s.lng, km: Math.round((route.km[from + i] - route.km[from]) * 100) / 100 }] : [];
});

const rideLeg = (service: string, at: TripStop[]): TripLeg => {
  const last = at[at.length - 1];
  return {
    mode: "bus", service, towards: last.name, minutes: Math.max(1, Math.ceil(last.km * MIN_PER_KM)), km: last.km,
    line: at.map((s) => [s.lat, s.lng]), stops: at, ride: true,
  };
};

/** The way of the bus to the stop, from the start of its route. null where it starts, or is not known. */
export function wayIn(service: string, stop: string, destination?: string): TripLeg | null {
  const found = findRoute(service, stop, destination);
  const at = found ? stopsOf(found.route, 0, found.from) : [];
  return at.length > 1 && at[at.length - 1].code === stop ? rideLeg(service, at) : null;
}

/** The ride from the stop to the end of the route. */
export function ridePlan(service: string, stop: string, destination?: string): TripPlan | null {
  const found = findRoute(service, stop, destination);
  if (!found) return null;
  const { route, from } = found;
  const at = stopsOf(route, from, route.stops.length - 1);
  if (at.length < 2 || at[0].code !== stop) return null;
  const leg = rideLeg(service, at);
  return { minutes: leg.minutes, walkMinutes: 0, changes: 0, legs: [leg] };
}

/** The most the ride can earn: staying on to the last stop. There is no bonus for finishing. */
export function rideReward(plan: TripPlan, c: Collection): { points: number; newStops: number; firstRides: number } {
  const leg = plan.legs[0];
  const a = legAward(leg, leg.stops.length - 1, new Set(c.seen), new Set(c.rode), false);
  return { points: a.points, newStops: a.newStops.length, firstRides: a.firstRide ? 1 : 0 };
}
