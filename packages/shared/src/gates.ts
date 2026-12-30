import { distanceKm, type Point } from "./geo";
import { choice, pickPlans, rides } from "./pickPlans";
import type { Gate, TripLeg, TripPlan } from "./types";

// Walks through a gate the rider saved. Maps take the paths of an estate for private and lead round it, even to the
// gate itself. So the part inside is worked out here, along the footpaths of the map where it has them, and only the part along the
// streets is asked for.

/** A gate helps only places this close to it: further off there may be a road or canal in between. */
const NEAR_GATE_KM = 0.25;
/** Where the map has no paths, they are taken to be this much longer than a straight line. A guess. */
const WINDING = 1.3;
/** The pace of the trip plans. */
export const WALK_KM_PER_MINUTE = 0.072;
/** Closer than this, the gate is as good as at the stop. */
const THERE_KM = 0.02;
/** Asking about a shortcut makes sense when a straight line would save this much. */
const WORTH_MINUTES = 2;
/** Two gates closer than this are the same one. */
const SAME_GATE_KM = 0.015;

/** The end of a walk that lies in the estate: where the trip starts, or where it ends. */
export type GateSide = "start" | "end";
/** The way on foot along the streets. */
export type StreetWalk = { km: number; line: [number, number][] };
export type AskWalk = (from: Point, to: Point) => Promise<StreetWalk>;
/** The way along the footpaths between home and a gate. null when the map has none. */
export type FindPath = (home: Point, gate: Point) => Promise<StreetWalk | null>;

const ends = (leg: TripLeg, side: GateSide) => {
  const [start, end] = [leg.stops[0], leg.stops[leg.stops.length - 1]];
  return side === "start" ? { home: start, street: end } : { home: end, street: start };
};

/** Which end of the walk could be in an estate. null: a walk in the middle of a trip, or no walk. */
export function gateSide(plan: TripPlan, index: number): GateSide | null {
  if (plan.legs[index]?.mode !== "walk" || plan.legs.length < 2) return null;
  return index === 0 ? "start" : index === plan.legs.length - 1 ? "end" : null;
}

/** Whether a shortcut could save enough to ask about one. Between public blocks people walk almost straight. */
export function couldCut(leg: TripLeg): boolean {
  const [start, end] = [leg.stops[0], leg.stops[leg.stops.length - 1]];
  return !leg.gate && !leg.other && leg.minutes - Math.ceil(distanceKm(start, end) / WALK_KM_PER_MINUTE) >= WORTH_MINUTES;
}

/**
 * The walk through the gate, given its part along the streets, and its part from home to the gate if that is known.
 * null when it does not save a minute.
 */
export function throughGate(leg: TripLeg, side: GateSide, gate: Gate, street: StreetWalk, path?: StreetWalk | null): TripLeg | null {
  const { home } = ends(leg, side);
  const km = (path?.km ?? distanceKm(home, gate) * WINDING) + street.km;
  const minutes = Math.max(1, Math.ceil(km / WALK_KM_PER_MINUTE));
  if (minutes >= leg.minutes) return null;
  const inside: [number, number][] = path ? [...path.line] : [[home.lat, home.lng], [gate.lat, gate.lng]];
  const { other: _, ...round } = leg;
  return {
    ...round, minutes, km, gate, other: round,
    line: side === "start" ? [...inside, ...street.line] : [...street.line, ...inside.reverse()],
    stops: leg.stops.map((s, i) => ({ ...s, km: i === 0 ? 0 : km })),
  };
}

/** The same walk the other way: round, or back through the gate. */
export function otherWalk(leg: TripLeg): TripLeg | null {
  if (!leg.other) return null;
  const { other, ...now } = leg;
  return { ...other, other: now };
}

/** The shortest way for the walk through any of the gates. null when none helps, or the streets could not be asked about. */
export async function bestGate(
  leg: TripLeg, side: GateSide, gates: Gate[], ask: AskWalk, find: FindPath = async () => null,
): Promise<TripLeg | null> {
  const { home, street } = ends(leg, side);
  const found = await Promise.all(gates.map(async (gate) => {
    const inside = distanceKm(home, gate);
    const direct = distanceKm(gate, street);
    // Not even in a straight line from there would it be shorter: no need to ask.
    if (inside > NEAR_GATE_KM || inside + direct >= leg.km) return null;
    const path = find(home, gate).catch(() => null);
    if (direct <= THERE_KM) return throughGate(leg, side, gate, { km: direct, line: [[street.lat, street.lng]] }, await path);
    try {
      const along = side === "start" ? await ask(gate, street) : await ask(street, gate);
      return throughGate(leg, side, gate, along, await path);
    } catch {
      return null;
    }
  }));
  return found.reduce((best, l) => (l && (!best || l.km < best.km) ? l : best), null);
}

/** The plan with its first and last walk through a saved gate, where that is shorter. */
export async function planWithGates(plan: TripPlan, gates: Gate[], ask: AskWalk, find?: FindPath): Promise<TripPlan> {
  const legs = await Promise.all(plan.legs.map(async (leg, i) => {
    const side = gateSide(plan, i);
    return (side && (await bestGate(leg, side, gates, ask, find))) || leg;
  }));
  const saved = legs.map((l, i) => plan.legs[i].minutes - l.minutes);
  const total = saved.reduce((a, b) => a + b, 0);
  if (total === 0) return plan;
  return {
    ...plan, legs,
    minutes: Math.max(1, plan.minutes - total),
    walkMinutes: Math.max(0, plan.walkMinutes - total),
    // A shorter walk to the same bus.
    ...(plan.leaveAt === undefined ? {} : { leaveAt: plan.leaveAt + saved[0] * 60_000 }),
  };
}

/** The gates with one more, in place of any at the same spot. */
export const withGate = (gates: Gate[], gate: Gate): Gate[] =>
  [gate, ...gates.filter((g) => distanceKm(g, gate) > SAME_GATE_KM)];

/** More than this many at one place are not asked about: each is a whole search for trips. */
const MAX_ASKED = 2;

/** The gates that could help at this end of a trip, closest first. */
export const gatesBy = (home: Point, gates: Gate[]): Gate[] =>
  gates.filter((g) => distanceKm(home, g) <= NEAR_GATE_KM).sort((a, b) => distanceKm(home, a) - distanceKm(home, b)).slice(0, MAX_ASKED);

/**
 * A trip found from (or to) a gate, made one from (or to) home: with the walk between home and its stop, round by the streets.
 * planWithGates then takes that through the gate. null: no rides.
 */
export async function fromHome(plan: TripPlan, side: GateSide, home: Point, ask: AskWalk): Promise<TripPlan | null> {
  const ridden = rides(plan);
  if (ridden.length === 0) return null;
  const first = side === "start";
  const stops = first ? ridden[0].stops : ridden[ridden.length - 1].stops;
  const stop = first ? stops[0] : stops[stops.length - 1];
  const { km, line } = first ? await ask(home, stop) : await ask(stop, home);
  const minutes = Math.max(1, Math.ceil(km / WALK_KM_PER_MINUTE));
  // Named as OneMap names the two ends.
  const end = { code: "", name: first ? "Origin" : "Destination", lat: home.lat, lng: home.lng };
  const [a, b] = first ? [end, stop] : [stop, end];
  const walk: TripLeg = { mode: "walk", service: "", towards: b.name, minutes, km, line, stops: [{ ...a, km: 0 }, { ...b, km }] };
  const old = plan.legs[first ? 0 : plan.legs.length - 1];
  const hadWalk = old.mode === "walk";
  const more = minutes - (hadWalk ? old.minutes : 0);
  const rest = !hadWalk ? plan.legs : first ? plan.legs.slice(1) : plan.legs.slice(0, -1);
  return {
    ...plan, legs: first ? [walk, ...rest] : [...rest, walk],
    minutes: plan.minutes + more, walkMinutes: plan.walkMinutes + more,
    ...(plan.leaveAt === undefined || !first ? {} : { leaveAt: plan.leaveAt - more * 60_000 }),
  };
}

/** The same buses and trains, from the same stop and to the same stop. */
const sameTrip = (plan: TripPlan) => {
  const r = rides(plan);
  return [choice(plan), r[0]?.stops[0].code, r[r.length - 1]?.stops.at(-1)?.code].join("|");
};

/**
 * Trips by stops that are only close through a gate. A search from home does not find them, as the way round to them is long; so
 * search from the gates too. `known`: those found from home. Only trips that do go through a gate, and none that are known.
 */
export async function plansByGates(
  from: Point, to: Point, gates: Gate[], known: Promise<TripPlan[]>, search: (from: Point, to: Point) => Promise<TripPlan[]>, ask: AskWalk, find?: FindPath,
): Promise<TripPlan[]> {
  const at = (side: GateSide, home: Point) => gatesBy(home, gates).map((gate) => ({ side, home, gate }));
  const found = await Promise.all([...at("start", from), ...at("end", to)].map(async ({ side, home, gate }) => {
    const plans = await (side === "start" ? search(gate, to) : search(from, gate)).catch(() => []);
    const seen = new Set((await known).map(sameTrip));
    return Promise.all(plans.filter((p) => !seen.has(sameTrip(p))).map(async (p) => {
      const whole = await fromHome(p, side, home, ask).catch(() => null);
      const through = whole && (await planWithGates(whole, gates, ask, find));
      const walk = through?.legs[side === "start" ? 0 : through.legs.length - 1];
      return through && walk?.gate ? [through] : [];
    }));
  }));
  return found.flat(2);
}

/** Those found from home with those by the gates: for the same buses, the better stop. */
export const withPlansByGates = (plans: TripPlan[], byGates: TripPlan[]): TripPlan[] =>
  (byGates.length === 0 ? plans : pickPlans([...plans, ...byGates]));
