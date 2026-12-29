import { describe, expect, it } from "vitest";
import { busRoutes, emptyCollection, farStep, nearestOnLine, pointAtKm, ridePlan, startTrip, tripStep, type FarState, type Fix } from "../src";

const T0 = 1_800_000_000_000;
const route = busRoutes["154"][0];
const plan = ridePlan("154", route.stops[5], route.stops[25])!;
const waiting = startTrip(plan, "There", T0, emptyCollection());
const riding = tripStep(waiting, { type: "board", at: T0, evidence: "moving" }).trip!;
const start = plan.legs[0].stops[0];
/** Out to sea, so away from every part of the trip. */
const off = (km: number) => ({ lat: start.lat - km / 111.2, lng: start.lng });
const fix = (at: { lat: number; lng: number }, s: number, more: Partial<Fix> = {}): Fix =>
  ({ ...at, accuracy: 10, speed: 0, at: T0 + s * 1000, ...more });
const feed = (fixes: Fix[], t = waiting, from: FarState = {}) => fixes.reduce((s, f) => farStep(s, t, f, f.at), from);
const every2s = (at: { lat: number; lng: number }, seconds: number, from = 0, more: Partial<Fix> = {}) =>
  Array.from({ length: seconds / 2 + 1 }, (_, i) => fix(at, from + i * 2, more));

describe("farStep", () => {
  it("says how far away the rider is once a run of fixes agrees", () => {
    expect(feed([fix(off(20), 0), fix(off(20), 1)]).km).toBeUndefined();
    expect(feed(every2s(off(20), 2)).km).toBeGreaterThan(5);
  });
  it("is quiet anywhere along the trip, before, at and past the rider's place on it", () => {
    const leg = plan.legs[0];
    for (const share of [0, 0.5, 1]) expect(feed(every2s(pointAtKm(leg, leg.km * share), 20))).toEqual({});
  });
  it("ignores a stray fix, rough fixes, and two far apart in time", () => {
    expect(feed([fix(off(20), 0), fix(start, 1), fix(off(20), 2), fix(off(20), 3)]).km).toBeUndefined();
    expect(feed(every2s(off(20), 20, 0, { accuracy: 200 }))).toEqual({});
    expect(feed([fix(off(20), 0), fix(off(20), 600)]).km).toBeUndefined();
  });
  it("leaves more room on a moving bus than on foot", () => {
    // The side of the first stop that leads away from the route.
    const near = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * Math.PI / 4)
      .map((a) => ({ lat: start.lat + Math.cos(a) * 0.8 / 111.2, lng: start.lng + Math.sin(a) * 0.8 / 111.2 }))
      .sort((a, b) => nearestOnLine(plan.legs[0], b).distance - nearestOnLine(plan.legs[0], a).distance)[0];
    const km = feed(every2s(near, 20)).km;
    expect(km).toBeGreaterThan(0.5);
    expect(km).toBeLessThan(1);
    expect(feed(every2s(near, 20), riding).km).toBeUndefined();
  });
  it("stays quiet when told to go on, until the rider has been back", () => {
    const quiet: FarState = { ...feed(every2s(off(20), 10)), quiet: true };
    expect(feed(every2s(off(20), 60, 12), waiting, quiet).quiet).toBe(true);
    expect(feed([fix(start, 80)], waiting, quiet)).toEqual({});
  });
});
