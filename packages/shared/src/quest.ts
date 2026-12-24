import type { TripLeg, TripPlan, TripStop } from "./types";

export const POINTS = { busPerKm: 5, mrtPerKm: 2, newStop: 3, firstRide: 30, change: 20, finish: 50 } as const;
export const LEVEL_SIZE = 300;
const TRIP_LOG_SIZE = 200;

/** legs: the ride keys of the vehicles taken, e.g. ["bus:155", "mrt:EW"]. */
export type TripLogEntry = {
  at: number; to: string; legs: string[]; km: number; points: number; finished: boolean; noPoints: boolean;
  /** A bus ridden with no destination: never counts as a finished trip. */
  ride?: true;
};
export type Collection = {
  version: 1; points: number; km: number; seen: string[]; rode: string[]; badges: string[]; trips: TripLogEntry[];
};
export const emptyCollection = (): Collection =>
  ({ version: 1, points: 0, km: 0, seen: [], rode: [], badges: [], trips: [] });

// The functions below take bus and MRT legs only; walk legs are never scored.

export function seenKey(leg: TripLeg, stop: TripStop): string {
  return leg.mode === "bus" ? `bus:${stop.code}` : `mrt:${stop.name}`;
}

export function rideKey(leg: TripLeg): string {
  return `${leg.mode}:${leg.service}`;
}

export type LegAward = {
  km: number; distancePoints: number; newStops: string[]; firstRide: boolean; change: boolean;
  points: number; seenAdd: string[]; rideKey: string; mode: "bus" | "mrt";
};

/** reached: index into leg.stops of the furthest stop reached. */
export function legAward(
  leg: TripLeg, reached: number, seen: ReadonlySet<string>, rode: ReadonlySet<string>, isChange: boolean,
): LegAward {
  const mode = leg.mode as LegAward["mode"];
  const km = leg.stops[reached].km;
  const distancePoints = Math.round(km * (mode === "bus" ? POINTS.busPerKm : POINTS.mrtPerKm));
  const seenAdd = [...new Set(leg.stops.slice(0, reached + 1).map((s) => seenKey(leg, s)))];
  // The first key is the boarding stop: collected, but worth nothing.
  const newStops = seenAdd.slice(1).filter((k) => !seen.has(k));
  const key = rideKey(leg);
  const firstRide = !rode.has(key);
  const points = distancePoints + newStops.length * POINTS.newStop
    + (firstRide ? POINTS.firstRide : 0) + (isChange ? POINTS.change : 0);
  return { km, distancePoints, newStops, firstRide, change: isChange, points, seenAdd, rideKey: key, mode };
}

/** The awards for riding every vehicle leg of the plan to its end. */
function planAwards(plan: TripPlan, c: Collection): LegAward[] {
  let after = c;
  return plan.legs.filter((l) => l.mode !== "walk").map((leg, i) => {
    const award = legAward(leg, leg.stops.length - 1, new Set(after.seen), new Set(after.rode), i > 0);
    after = applyLeg(after, award);
    return award;
  });
}

/** What finishing the plan would earn: all its points, and how much of it is new. */
export function planReward(plan: TripPlan, c: Collection): { points: number; newStops: number; firstRides: number } {
  const awards = planAwards(plan, c);
  return {
    points: estimatePlan(plan, c).reduce((sum, row) => sum + row.points, 0),
    newStops: awards.reduce((sum, a) => sum + a.newStops.length, 0),
    firstRides: awards.filter((a) => a.firstRide).length,
  };
}

/** What finishing the plan would earn, one row per kind of points. */
export function estimatePlan(plan: TripPlan, c: Collection): { label: string; points: number }[] {
  const awards = planAwards(plan, c);

  const distance = (mode: LegAward["mode"], name: string) => {
    const legs = awards.filter((a) => a.mode === mode);
    const km = legs.reduce((sum, a) => sum + a.km, 0);
    return { label: `${km.toFixed(1)} km by ${name}`, points: legs.reduce((sum, a) => sum + a.distancePoints, 0) };
  };
  const newStops = awards.reduce((sum, a) => sum + a.newStops.length, 0);
  const firstRides = awards.filter((a) => a.firstRide).length;
  const changes = awards.filter((a) => a.change).length;

  return [
    distance("bus", "bus"),
    distance("mrt", "MRT"),
    { label: "New stops and stations", points: newStops * POINTS.newStop },
    { label: firstRides === 1 ? "First ride" : "First rides", points: firstRides * POINTS.firstRide },
    { label: changes === 1 ? "Change" : `${changes} changes`, points: changes * POINTS.change },
    { label: "Finish the trip", points: POINTS.finish },
  ].filter((row) => row.points > 0);
}

export function applyLeg(c: Collection, a: LegAward): Collection {
  return {
    ...c,
    points: c.points + a.points,
    km: Math.round((c.km + a.km) * 10) / 10,
    seen: [...new Set([...c.seen, ...a.seenAdd])],
    rode: [...new Set([...c.rode, a.rideKey])],
  };
}

/** Logs the trip (newest first) and updates badges. Leg points are already in c, from applyLeg. */
export function closeTrip(c: Collection, entry: TripLogEntry, finishBonus: boolean): Collection {
  const next: Collection = {
    ...c,
    points: c.points + (finishBonus ? POINTS.finish : 0),
    trips: [entry, ...c.trips].slice(0, TRIP_LOG_SIZE),
  };
  // A badge once earned stays, even after the trip that earned it drops off the log.
  next.badges = BADGES.filter((b) => c.badges.includes(b.id) || b.test(next)).map((b) => b.id);
  return next;
}

export type Badge = { id: string; name: string; how: string; test: (c: Collection) => boolean };

// Trips that earned no points (location off) count towards no badge.
const finishedTrips = (c: Collection) => c.trips.filter((t) => t.finished && !t.noPoints);

export const BADGES: Badge[] = [
  { id: "first", name: "First trip", how: "Finish a trip", test: (c) => finishedTrips(c).length >= 1 },
  { id: "explore", name: "Explorer", how: "Collect 25 stops and stations", test: (c) => c.seen.length >= 25 },
  { id: "line", name: "Line rider", how: "Ride an MRT line", test: (c) => c.rode.some((k) => k.startsWith("mrt:")) },
  {
    id: "both", name: "Bus and train", how: "Finish a trip using both a bus and the MRT",
    test: (c) => finishedTrips(c).some((t) =>
      t.legs.some((k) => k.startsWith("bus:")) && t.legs.some((k) => k.startsWith("mrt:"))),
  },
  { id: "km50", name: "50 km club", how: "Ride 50 km in total", test: (c) => c.km >= 50 },
  { id: "regular", name: "Regular", how: "Finish 5 trips", test: (c) => finishedTrips(c).length >= 5 },
];

export function levelOf(points: number): { level: number; into: number; toNext: number } {
  const into = points % LEVEL_SIZE;
  return { level: Math.floor(points / LEVEL_SIZE) + 1, into, toNext: LEVEL_SIZE - into };
}
