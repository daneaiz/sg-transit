import { describe, expect, it, vi } from "vitest";
import {
  bestGate, emptyCollection, fromHome, plansByGates, withPlansByGates, gateSide, couldCut, otherWalk, planWithGates, startTrip, throughGate, tripStep, withGate,
  type Gate, type TripLeg, type TripPlan,
} from "../src";

const KM = (6371 * Math.PI) / 180;
const at = (north: number, east: number) => ({ lat: 1.31 + north / KM, lng: 103.93 + east / (KM * Math.cos((1.31 * Math.PI) / 180)) });
const stop = (name: string, p: { lat: number; lng: number }, km: number) => ({ code: "", name, km, ...p });

const home = at(0, 0), busStop = at(0.2, 0), far = at(5, 0);
const gate: Gate = { ...at(0.16, 0), name: "Gate on Marine Parade Rd", near: "Lagoon View" };
const walk = (from: typeof home, to: typeof home, km: number, minutes: number): TripLeg => ({
  mode: "walk", service: "", towards: "To", minutes, km, line: [[from.lat, from.lng], [to.lat, to.lng]],
  stops: [stop("From", from, 0), stop("To", to, km)],
});
const bus: TripLeg = { ...walk(busStop, far, 5, 20), mode: "bus", service: "43" };
const out = walk(home, busStop, 0.543, 8);
const back = walk(busStop, home, 0.543, 8);
const plan = (...legs: TripLeg[]): TripPlan => ({ minutes: 40, walkMinutes: 14, changes: 0, legs, leaveAt: 1_000_000 });
const street = vi.fn(async (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  ({ km: 0.04, line: [[a.lat, a.lng], [b.lat, b.lng]] as [number, number][] }));

describe("gateSide", () => {
  it("is the end of the first or last walk that is not the stop", () => {
    const p = plan(out, bus, walk(far, at(5.1, 0), 0.1, 2), bus, back);
    expect([0, 1, 2, 3, 4].map((i) => gateSide(p, i))).toEqual(["start", null, null, null, "end"]);
  });
});

describe("couldCut", () => {
  it("asks only where a straight line would save two minutes", () => {
    expect(couldCut(out)).toBe(true);
    expect(couldCut(walk(home, busStop, 0.25, 4))).toBe(false);
    // Round a few public blocks: not much of a detour, but people cut between them.
    expect(couldCut(walk(home, at(0.415, 0), 0.64, 9))).toBe(true);
  });
});

describe("bestGate", () => {
  it("goes from home through the gate to the stop", async () => {
    const l = (await bestGate(out, "start", [gate], street))!;
    expect(l.km).toBeCloseTo(0.16 * 1.3 + 0.04, 3);
    expect(l.minutes).toBe(4);
    expect(l.line[0]).toEqual([home.lat, home.lng]);
    expect(l.line[1]).toEqual([gate.lat, gate.lng]);
    expect(l.line.at(-1)![0]).toBeCloseTo(busStop.lat, 6);
    expect(l.stops.map((s) => s.km)).toEqual([0, l.km]);
    expect(l.gate).toBe(gate);
  });

  it("goes from the stop through the gate to home, in that order", async () => {
    const l = (await bestGate(back, "end", [gate], street))!;
    expect(l.line[0][0]).toBeCloseTo(busStop.lat, 6);
    expect(l.line.at(-1)).toEqual([home.lat, home.lng]);
    expect(l.line.at(-2)).toEqual([gate.lat, gate.lng]);
  });

  it("follows the footpaths to the gate where the map has them, and back", async () => {
    const mid: [number, number] = [at(0.08, 0.02).lat, at(0.08, 0.02).lng];
    const find = async (h: typeof home, g: typeof home) => ({ km: 0.18, line: [[h.lat, h.lng], mid, [g.lat, g.lng]] as [number, number][] });
    const l = (await bestGate(out, "start", [gate], street, find))!;
    expect(l.km).toBeCloseTo(0.22, 6);
    expect(l.line.slice(0, 3)).toEqual([[home.lat, home.lng], mid, [gate.lat, gate.lng]]);
    const b = (await bestGate(back, "end", [gate], street, find))!;
    expect(b.line.slice(-3)).toEqual([[gate.lat, gate.lng], mid, [home.lat, home.lng]]);
    const none = (await bestGate(out, "start", [gate], street, () => Promise.reject(new Error("no map"))))!;
    expect(none.km).toBeCloseTo(0.16 * 1.3 + 0.04, 3);
  });

  it("does not ask about a gate too far from home, or one out of the way", async () => {
    street.mockClear();
    expect(await bestGate(walk(at(-0.2, 0), busStop, 0.9, 13), "start", [gate], street)).toBeNull();
    expect(await bestGate(walk(home, busStop, 0.2, 3), "start", [gate], street)).toBeNull();
    expect(street).not.toHaveBeenCalled();
  });

  it("keeps the way round when the streets cannot be asked about, or the gate saves nothing", async () => {
    expect(await bestGate(out, "start", [gate], () => Promise.reject(new Error("down")))).toBeNull();
    expect(throughGate(out, "start", gate, { km: 0.5, line: [] })).toBeNull();
  });

  it("takes the shortest of several gates", async () => {
    const worse = { ...at(0.1, 0.15), name: "Other", near: "" };
    expect((await bestGate(out, "start", [worse, gate], street))!.gate).toBe(gate);
  });
});

describe("otherWalk", () => {
  it("goes round, and back through the gate", async () => {
    const l = (await bestGate(out, "start", [gate], street))!;
    const round = otherWalk(l)!;
    expect(round).toMatchObject({ km: 0.543, minutes: 8, line: out.line });
    expect(round.gate).toBeUndefined();
    expect(couldCut(round)).toBe(false);
    expect(otherWalk(round)).toEqual(l);
    expect(otherWalk(out)).toBeNull();
  });
});

describe("planWithGates", () => {
  it("shortens the plan and leaves later", async () => {
    const p = await planWithGates(plan(out, bus, walk(far, at(5.1, 0), 0.1, 2)), [gate], street);
    expect(p).toMatchObject({ minutes: 36, walkMinutes: 10, leaveAt: 1_000_000 + 4 * 60_000 });
    expect(p.legs[1]).toBe(bus);
  });

  it("does not leave later for a shorter walk at the end", async () => {
    const p = await planWithGates(plan(bus, back), [gate], street);
    expect(p).toMatchObject({ minutes: 36, leaveAt: 1_000_000 });
  });

  it("is the same plan with no gate that helps", async () => {
    const p = plan(out, bus);
    expect(await planWithGates(p, [], street)).toBe(p);
  });
});

describe("withGate", () => {
  it("replaces a gate at the same spot", () => {
    const again = { ...gate, lat: gate.lat + 0.005 / KM, name: "Again" };
    expect(withGate([gate], again)).toEqual([again]);
    expect(withGate([gate], { ...gate, ...at(0.3, 0) })).toHaveLength(2);
  });
});

describe("changeWalk", () => {
  const trip = startTrip(plan(out, bus), "Far", 0, emptyCollection());
  it("swaps the walk under way and starts its time afresh", async () => {
    const l = (await bestGate(out, "start", [gate], street))!;
    const t = tripStep(trip, { type: "changeWalk", leg: 0, walk: l, now: 300_000 }).trip!;
    expect(t.plan.legs[0]).toBe(l);
    expect(tripStep(t, { type: "tick", now: 360_000 }).trip!.leg).toBe(0);
    expect(trip.plan.legs[0]).toBe(out);
  });
  it("does nothing once that walk is over", () => {
    const riding = tripStep(trip, { type: "arrived", now: 1000 }).trip!;
    expect(tripStep(riding, { type: "changeWalk", leg: 0, walk: out, now: 2000 }).trip!.plan).toBe(riding.plan);
  });
});

describe("trips by a stop close to a gate", () => {
  const side = { ...at(0.17, 0.01), code: "2" }; // beside the gate, but a long way round
  const long = vi.fn(async (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
    const nearGate = [a, b].some((p) => p.lat === gate.lat && p.lng === gate.lng);
    return { km: nearGate ? 0.02 : 1, line: [[a.lat, a.lng], [b.lat, b.lng]] as [number, number][] };
  });
  const ride = (service: string, from: typeof home, code: string): TripLeg => ({
    ...bus, service, stops: [{ ...stop("Board", from, 0), code }, { ...stop("Off", far, 5), code: "9" }],
  });
  const p43 = plan(out, ride("43", busStop, "1"));
  const byGate = { ...plan(walk(gate, side, 0.02, 1), ride("43", side, "2")), minutes: 26, walkMinutes: 1 };

  it("puts in the walk from home, and leaves earlier for it", async () => {
    const p = (await fromHome(byGate, "start", home, long))!;
    expect(p.legs.map((l) => l.mode)).toEqual(["walk", "bus"]);
    expect(p.legs[0].stops.map((s) => s.name)).toEqual(["Origin", "Board"]);
    expect(p).toMatchObject({ minutes: 39, walkMinutes: 14, leaveAt: 1_000_000 - 13 * 60_000 });
  });

  it("adds the walk where the stop is at the gate, and at the end of a trip", async () => {
    const p = (await fromHome({ ...plan(ride("43", side, "2")), minutes: 20, walkMinutes: 0 }, "end", home, long))!;
    expect(p.legs.map((l) => l.mode)).toEqual(["bus", "walk"]);
    expect(p.legs[1].stops.map((s) => s.name)).toEqual(["Off", "Destination"]);
    expect(p).toMatchObject({ minutes: 34, walkMinutes: 14, leaveAt: 1_000_000 });
    expect(await fromHome(plan(out), "start", home, long)).toBeNull();
  });

  it("finds the closer stop, and offers it in place of the other for the same bus", async () => {
    const search = vi.fn(async () => [byGate]);
    const more = await plansByGates(home, far, [gate], Promise.resolve([p43]), search, long);
    expect(search.mock.calls).toEqual([[gate, far]]);
    expect(more).toHaveLength(1);
    expect(more[0].legs[0]).toMatchObject({ gate, minutes: 4 });
    // The long way is still there, for when the gate is locked.
    expect(otherWalk(more[0].legs[0])!.km).toBe(1);
    const kept = withPlansByGates([p43], more);
    expect(kept).toHaveLength(1);
    expect(kept[0].legs[1].stops[0].code).toBe("2");
  });

  it("keeps what was found from home when the search fails, finds the same, or no gate is close", async () => {
    const run = (search: () => Promise<TripPlan[]>, gates = [gate]) => plansByGates(home, far, gates, Promise.resolve([p43]), search, long);
    expect(await run(() => Promise.reject(new Error("down")))).toEqual([]);
    expect(await run(async () => [p43])).toEqual([]);
    const search = vi.fn(async () => [byGate]);
    expect(await run(search, [{ ...gate, ...at(1, 1) }])).toEqual([]);
    expect(search).not.toHaveBeenCalled();
    expect(withPlansByGates([p43], [])).toEqual([p43]);
  });
});
