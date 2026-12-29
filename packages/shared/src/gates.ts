import { distanceKm, type Point } from "./geo";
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
