import { busRoutes, distanceKm, stops } from "@transport/shared";
import type { BusStop, Point, TripPlan } from "@transport/shared";
import { getToken, planTrips, walkingLeg } from "./onemap";

// OneMap gives 3 trips at most for one question, and often leaves out a direct bus that takes a few minutes more. So ask
// it several questions, and about the direct buses by the stops they call at.

const MAX_PLANS = 8;
const MAX_DIRECT = 4;
/** How far a stop of a direct bus may be from either end, in a straight line. */
const WALK_KM = 0.8;
/** Trips this much slower than the fastest are not worth offering. */
const MAX_EXTRA_MINUTES = 30;
/** A longer walk to the same buses must save more than this. */
const WORTH_WALKING_MINUTES = 5;
const LATER_MS = 15 * 60 * 1000;
// The app gives up after 10 s.
const PLAN_TIMEOUT_MS = 5500;
const WALK_TIMEOUT_MS = 3000;
/** Already at the stop. */
const AT_STOP_KM = 0.02;

// Rough, to rank the direct buses only: streets are longer than straight lines, walked at 4.5 km/h; buses do 18 km/h.
const WALK_MINUTES_PER_KM = 1.3 * (60 / 4.5);
const BUS_MINUTES_PER_KM = 60 / 18;

export type DirectBus = { service: string; board: BusStop; alight: BusStop; estimate: number };

/** The buses that go from near one point to near the other without a change, quickest first. */
export function directBuses(from: Point, to: Point): DirectBus[] {
  const near = (p: Point) =>
    new Map(stops.flatMap((s) => {
      const km = distanceKm(p, s);
      return km <= WALK_KM ? [[s.code, { stop: s, walk: km * WALK_MINUTES_PER_KM }] as const] : [];
    }));
  const starts = near(from);
  const ends = near(to);
  const found: DirectBus[] = [];
  for (const [service, directions] of Object.entries(busRoutes)) {
    let best: DirectBus | null = null;
    for (const { stops: codes, km } of directions) {
      // The best stop to have boarded at so far. `cost` leaves out the ride, counted from the start of the route.
      let board: { stop: BusStop; cost: number } | null = null;
      codes.forEach((code, i) => {
        const ride = km[i] * BUS_MINUTES_PER_KM;
        const end = ends.get(code);
        if (board && end) {
          const estimate = board.cost + ride + end.walk;
          if (!best || estimate < best.estimate) best = { service, board: board.stop, alight: end.stop, estimate };
        }
        const start = starts.get(code);
        if (start && (!board || start.walk - ride < board.cost)) board = { stop: start.stop, cost: start.walk - ride };
      });
    }
    if (best) found.push(best);
  }
  return found.sort((a, b) => a.estimate - b.estimate);
}

const rides = (plan: TripPlan) => plan.legs.filter((l) => l.mode !== "walk");
/** Trips on the same buses and trains are the same choice. */
const choice = (plan: TripPlan) => rides(plan).map((l) => l.service).join(">");

/** The trip on one direct bus, with the walks at both ends, or null when OneMap does not send riders on it now. */
async function directPlan(from: Point, to: Point, bus: DirectBus, now: Date): Promise<TripPlan | null> {
  const plans = await planTrips(bus.board, bus.alight, now, { mode: "BUS", signal: AbortSignal.timeout(PLAN_TIMEOUT_MS) });
  const ride = plans.map(rides).find((legs) => legs.length === 1 && legs[0].service === bus.service)?.[0];
  if (!ride) return null;
  const board = ride.stops[0];
  const alight = ride.stops[ride.stops.length - 1];
  const signal = AbortSignal.timeout(WALK_TIMEOUT_MS);
  // Named as OneMap names the two ends.
  const [before, after] = await Promise.all([
    distanceKm(from, board) > AT_STOP_KM ? walkingLeg({ ...from, name: "Origin" }, board, signal) : null,
    distanceKm(alight, to) > AT_STOP_KM ? walkingLeg(alight, { ...to, name: "Destination" }, signal) : null,
  ]);
  const walkMinutes = (before?.minutes ?? 0) + (after?.minutes ?? 0);
  return {
    minutes: walkMinutes + ride.minutes,
    walkMinutes,
    changes: 0,
    legs: [before, ride, after].filter((l) => l !== null),
  };
}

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

/** Ways to make a trip by public transport, leaving about now. Fails only when OneMap answers none of the questions. */
export async function tripPlans(from: Point, to: Point, now = new Date()): Promise<TripPlan[]> {
  await getToken(); // once, not once for each question
  const ask = (mode: "TRANSIT" | "BUS", when: Date) =>
    planTrips(from, to, when, { mode, signal: AbortSignal.timeout(PLAN_TIMEOUT_MS) });
  const [general, direct] = await Promise.all([
    Promise.allSettled([ask("TRANSIT", now), ask("BUS", now), ask("TRANSIT", new Date(now.getTime() + LATER_MS))]),
    Promise.allSettled(directBuses(from, to).slice(0, MAX_DIRECT).map((bus) => directPlan(from, to, bus, now))),
  ]);
  const answered = general.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (answered.length === 0) throw (general[0] as PromiseRejectedResult).reason;
  const directs = direct.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : []));
  return pickPlans([...answered.flat(), ...directs]);
}
