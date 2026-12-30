import AsyncStorage from '@react-native-async-storage/async-storage';
import { bestGate, gateSide, nearestStops, plansByGates, planWithGates, stops, withGate, withPlansByGates, type Gate, type Point, type TripPlansResponse } from '@transport/shared';
import { api } from '../api';
import { addressAt } from '../lib/address';
import { gateName, gateNews, isGate } from '../lib/gates';
import { footpath } from '../lib/footpath';
import { createListStore } from '../lib/listStore';
import { questStore } from './useQuest';

/** The gates stay on the phone. Only where one is goes out, to ask for the way along the streets, and for trips, from there. */
export const savedGates = createListStore(AsyncStorage, 'saved-gates', isGate);

/** Once there are trips to show, this is as long as they wait for others by stops close to a gate. */
const MORE_MS = 4000;

/** Ways to make a trip, with their walks through the saved gates where that is shorter, and by the stops close to those. */
export async function tripPlans(from: Point, to: Point): Promise<TripPlansResponse> {
  const asking = api.tripPlans(from, to);
  // Its failure is for the caller, below.
  asking.catch(() => {});
  await savedGates.load();
  const gates = savedGates.get();
  if (gates.length === 0) return asking;
  // Many plans share a walk.
  const asked = new Map<string, ReturnType<typeof api.walk>>();
  const ask = (a: Point, b: Point) => {
    const key = [a.lat, a.lng, b.lat, b.lng].join(',');
    const known = asked.get(key) ?? api.walk(a, b);
    asked.set(key, known);
    return known;
  };
  const search = async (a: Point, b: Point) => (await api.tripPlans(a, b)).plans;
  const more = plansByGates(from, to, gates, asking.then((f) => f.plans), search, ask, footpath).catch(() => []);
  const found = await asking;
  const all = (plans: TripPlansResponse['plans']) => Promise.all(plans.map((plan) => planWithGates(plan, gates, ask, footpath)));
  // At night, with nothing to take now, the first trips of the morning are from home only.
  const wait = found.plans.length > 0 ? Promise.race([more, new Promise<[]>((r) => setTimeout(() => r([]), MORE_MS))]) : [];
  const [plans, later, byGates] = await Promise.all([all(found.plans), found.later && all(found.later), wait]);
  return {
    plans: withPlansByGates(plans, byGates).sort((a, b) => a.minutes - b.minutes),
    ...(later && { later: later.sort((a, b) => (a.leaveAt ?? 0) - (b.leaveAt ?? 0)) }),
  };
}

const NAME_MS = 3000;

/** Saves a gate, named after its road. False when the phone would not have it. */
export async function addGate(at: Point): Promise<boolean> {
  const road = await Promise.race([addressAt(at, true), new Promise<null>((r) => setTimeout(() => r(null), NAME_MS))]);
  const gate: Gate = { lat: at.lat, lng: at.lng, name: gateName(road), near: nearestStops(stops, at, 1)[0]?.name ?? '' };
  if (!(await savedGates.update((l) => withGate(l, gate)))) return false;
  await tryOnWalk(gate);
  return true;
}

const listeners = new Set<(text: string) => void>();
/** Hears how a gate just saved changed the walk under way. Returns what stops it. */
export function onGateNews(l: (text: string) => void): () => void {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Takes the walk under way through the gate, if that is shorter. */
async function tryOnWalk(gate: Gate) {
  const trip = questStore.getTrip();
  if (!trip || trip.sample) return;
  const index = trip.leg;
  const leg = trip.plan.legs[index];
  const side = gateSide(trip.plan, index);
  if (!side) return;
  let failed = false;
  const walk = await bestGate(leg, side, [gate], (from, to) => api.walk(from, to).catch((e: unknown) => {
    failed = true;
    throw e;
  }), footpath);
  if (walk) await questStore.dispatch({ type: 'changeWalk', leg: index, walk, now: Date.now() });
  listeners.forEach((l) => l(gateNews(walk ? leg.minutes - walk.minutes : failed ? null : 0)));
}
