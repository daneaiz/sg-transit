import { LINES } from "./mrt";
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
/** Running counts for badges, since the trip log keeps only the newest trips. See addTrip for what counts. */
export type Totals = {
  finished: number; both: number; rides: number; early: number; owl: number;
  /** Different days ridden, and the last of them, as a day number in Singapore. */
  days: number; lastDay: number;
  /** The most changes in one trip, and the most km. */
  changes: number; haul: number;
  /** Has arrived at Changi Airport by train. */
  airport: boolean;
};
/** badges: see badgeKey. */
export type Collection = {
  version: 1; points: number; km: number; seen: string[]; rode: string[]; badges: string[]; trips: TripLogEntry[];
  totals: Totals;
};
const noTotals = (): Totals =>
  ({ finished: 0, both: 0, rides: 0, early: 0, owl: 0, days: 0, lastDay: -1, changes: 0, haul: 0, airport: false });
export const emptyCollection = (): Collection =>
  ({ version: 1, points: 0, km: 0, seen: [], rode: [], badges: [], trips: [], totals: noTotals() });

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
    // The first stop is where the rider boarded.
    totals: a.seenAdd.slice(1).includes(AIRPORT) ? { ...c.totals, airport: true } : c.totals,
  };
}

const HOUR_MS = 3600_000;
/** Singapore is 8 hours ahead all year. */
const SG_MS = 8 * HOUR_MS;

/** A trip that earned no points (location off) counts towards no badge. */
function addTrip(t: Totals, e: TripLogEntry): Totals {
  if (e.noPoints) return t;
  const local = e.at + SG_MS;
  const day = Math.floor(local / (24 * HOUR_MS));
  const hour = Math.floor(local / HOUR_MS) % 24;
  const used = (mode: LegAward["mode"]) => e.legs.some((k) => k.startsWith(`${mode}:`));
  return {
    ...t,
    finished: t.finished + (e.finished ? 1 : 0),
    both: t.both + (e.finished && used("bus") && used("mrt") ? 1 : 0),
    rides: t.rides + (e.ride ? 1 : 0),
    // The small hours belong to the night before.
    early: t.early + (hour >= 4 && hour < 7 ? 1 : 0),
    owl: t.owl + (hour >= 22 || hour < 4 ? 1 : 0),
    days: t.days + (day !== t.lastDay ? 1 : 0),
    lastDay: day,
    changes: Math.max(t.changes, e.legs.length - 1),
    haul: Math.max(t.haul, e.km),
  };
}

/** A badge once earned stays, whatever happens to what earned it. */
const withBadges = (c: Collection): Collection => ({
  ...c,
  badges: BADGES.flatMap((b) => b.levels
    .map((l, i) => ({ key: badgeKey(b.id, i + 1), reached: b.count(c) >= l.at }))
    .filter(({ key, reached }) => reached || c.badges.includes(key)).map(({ key }) => key)),
});

/** A collection as saved, brought up to date: totals are counted from the trip log if it has none, then its badges. */
export function catchUp(saved: Omit<Collection, "totals"> & { totals?: Totals }): Collection {
  const totals = saved.totals
    ?? saved.trips.reduceRight(addTrip, { ...noTotals(), airport: saved.seen.includes(AIRPORT) });
  return withBadges({ ...saved, totals });
}

/** Logs the trip (newest first) and updates badges. Leg points are already in c, from applyLeg. */
export function closeTrip(c: Collection, entry: TripLogEntry, finishBonus: boolean): Collection {
  return withBadges({
    ...c,
    points: c.points + (finishBonus ? POINTS.finish : 0),
    trips: [entry, ...c.trips].slice(0, TRIP_LOG_SIZE),
    totals: addTrip(c.totals, entry),
  });
}

/** One level of a badge. at: the count that reaches it. how: what to do. */
export type BadgeLevel = { at: number; how: string };
/** levels: lowest first; a badge earned once has one. count: how far the rider has got. */
export type Badge = { id: string; name: string; levels: BadgeLevel[]; count: (c: Collection) => number };

/** How a badge's level is saved: "km50", "km50:2", "km50:3". The first is as it was before badges had levels. */
export const badgeKey = (id: string, level: number) => (level === 1 ? id : `${id}:${level}`);

/** The highest level held in keys, 0 for none. */
export const badgeLevel = (b: Badge, keys: readonly string[]): number =>
  b.levels.reduce((best, _, i) => (keys.includes(badgeKey(b.id, i + 1)) ? i + 1 : best), 0);

const AIRPORT = "mrt:Changi Airport";
const GARDENS = "mrt:Gardens By The Bay";

const levels = (ats: number[], how: (n: number) => string): BadgeLevel[] => ats.map((at) => ({ at, how: how(at) }));
const trips = (n: number) => (n === 1 ? "a trip" : `${n} trips`);

export const BADGES: Badge[] = [
  { id: "first", name: "First trip", levels: levels([1], () => "Finish a trip"), count: (c) => c.totals.finished },
  { id: "regular", name: "Regular", levels: levels([5, 50, 200], (n) => `Finish ${n} trips`), count: (c) => c.totals.finished },
  {
    id: "explore", name: "Explorer", levels: levels([25, 100, 500], (n) => `Collect ${n} stops and stations`),
    count: (c) => c.seen.length,
  },
  {
    id: "buff", name: "Bus buff", levels: levels([10, 50, 150], (n) => `Ride ${n} different bus services`),
    count: (c) => c.rode.filter((k) => k.startsWith("bus:")).length,
  },
  {
    id: "line", name: "Line rider",
    levels: levels([1, 3, 6], (n) => (n === 1 ? "Ride an MRT line" : n === 6 ? "Ride all 6 MRT lines" : `Ride ${n} MRT lines`)),
    // LRT lines are not among them.
    count: (c) => LINES.filter((l) => c.rode.includes(`mrt:${l.code}`)).length,
  },
  {
    id: "both", name: "Bus and train", levels: levels([1, 10, 50], (n) => `Finish ${trips(n)} using both a bus and the MRT`),
    count: (c) => c.totals.both,
  },
  {
    id: "km50", name: "Distance club", levels: levels([50, 250, 1000], (n) => `Ride ${n.toLocaleString("en-SG")} km in total`),
    count: (c) => c.km,
  },
  { id: "haul", name: "Long haul", levels: levels([10, 20, 40], (n) => `Ride ${n} km in one trip`), count: (c) => c.totals.haul },
  {
    id: "quick", name: "Quick change",
    levels: levels([1, 2, 3], (n) => (n === 1 ? "Change once in one trip" : `Change ${n} times in one trip`)),
    count: (c) => c.totals.changes,
  },
  {
    id: "free", name: "Free spirit",
    levels: levels([1, 10, 50], (n) => (n === 1 ? "Ride a bus with no destination" : `Ride with no destination ${n} times`)),
    count: (c) => c.totals.rides,
  },
  { id: "early", name: "Early bird", levels: levels([1, 10, 50], (n) => `Start ${trips(n)} before 7\u00a0am`), count: (c) => c.totals.early },
  { id: "owl", name: "Night owl", levels: levels([1, 10, 50], (n) => `Start ${trips(n)} after 10\u00a0pm`), count: (c) => c.totals.owl },
  { id: "rain", name: "Rain or shine", levels: levels([7, 30, 100], (n) => `Ride on ${n} different days`), count: (c) => c.totals.days },
  { id: "fly", name: "Take-off", levels: levels([1], () => "Reach Changi Airport by train"), count: (c) => (c.totals.airport ? 1 : 0) },
  {
    id: "tree", name: "Supertree", levels: levels([1], () => "Collect Gardens by the Bay station"),
    count: (c) => (c.seen.includes(GARDENS) ? 1 : 0),
  },
];

export function levelOf(points: number): { level: number; into: number; toNext: number } {
  const into = points % LEVEL_SIZE;
  return { level: Math.floor(points / LEVEL_SIZE) + 1, into, toNext: LEVEL_SIZE - into };
}
