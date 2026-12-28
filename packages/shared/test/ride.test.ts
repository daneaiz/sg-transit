import { describe, expect, it } from "vitest";
import {
  boardingStep, busRoutes, closeTrip, emptyCollection, findRoute, isRide, pointAtKm, ridePlan, rideReward, startTrip,
  stops, stopsBefore, tripStep, busKm, wayAlong, wayFrom, wayIn, roadBetween, distanceKm, legLine, rideKm, stopOnLine, type Point, type ActiveTrip, type BoardingState, type Collection, type Fix, type TripEffect, type TripEvent,
} from "../src";

const lengthOf = (line: Point[]) => line.slice(1).reduce((sum, b, i) => sum + distanceKm(line[i], b), 0);
/** How far p is from a line, in km. */
const nearestTo = (line: Point[], p: Point) => Math.min(...line.slice(1).flatMap((b, i) => Array.from({ length: 201 }, (_, t) =>
  distanceKm(p, { lat: line[i].lat + (b.lat - line[i].lat) * t / 200, lng: line[i].lng + (b.lng - line[i].lng) * t / 200 }))));

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const ROUTE = busRoutes["154"][0];
const plan = ridePlan("154", ROUTE.stops[5])!;
const leg = plan.legs[0];

function fixAt(km: number, at: number, off = 0): Fix {
  const p = pointAtKm(leg, km);
  return { lat: p.lat + off, lng: p.lng, accuracy: 10, speed: 8, at };
}

/** Runs events on a boarded ride, collecting every effect. */
function ride(events: TripEvent[], c: Collection = emptyCollection()) {
  let trip: ActiveTrip | null = startTrip(plan, leg.towards, T0, c);
  const effects: TripEffect[] = [];
  for (const e of [{ type: "board", at: T0, evidence: "moving" } as TripEvent, ...events]) {
    if (!trip) break;
    const step = tripStep(trip, e);
    trip = step.trip;
    effects.push(...step.effects);
  }
  const close = effects.find((e) => e.type === "close");
  return { trip, close: close?.type === "close" ? close : undefined };
}
const fix = (km: number, at: number, off = 0): TripEvent => ({ type: "fix", fix: fixAt(km, at, off), now: at });

describe("stopsBefore", () => {
  it("lists where the bus has been, from the start of its route", () => {
    const before = stopsBefore("154", ROUTE.stops[5]);
    expect(before.map((s) => s.code)).toEqual(ROUTE.stops.slice(0, 5));
    expect(before.every((s) => s.name)).toBe(true);
  });
  it("goes by the bus's direction", () => {
    for (const route of busRoutes["154"]) {
      expect(stopsBefore("154", route.stops[3], route.stops.at(-1)).map((s) => s.code)).toEqual(route.stops.slice(0, 3));
    }
  });
  it("is empty where the route starts and for an unknown service", () => {
    expect(stopsBefore("154", ROUTE.stops[0], ROUTE.stops.at(-1))).toEqual([]);
    expect(stopsBefore("nope", ROUTE.stops[5])).toEqual([]);
  });
});

describe("findRoute", () => {
  it("picks the direction that ends at the bus's destination", () => {
    for (const route of busRoutes["154"]) {
      const last = route.stops[route.stops.length - 1];
      expect(findRoute("154", route.stops[3], last)?.route).toBe(route);
    }
  });
  it("has nothing for the last stop of a route or an unknown service", () => {
    expect(findRoute("154", ROUTE.stops[ROUTE.stops.length - 1], ROUTE.stops[ROUTE.stops.length - 1])).toBeNull();
    expect(findRoute("nope", ROUTE.stops[0])).toBeNull();
  });
  it("starts a loop at its first call, not its last", () => {
    const loop = Object.entries(busRoutes).find(([, rs]) => rs.length === 1 && rs[0].stops[0] === rs[0].stops.at(-1))!;
    const code = loop[1][0].stops[0];
    expect(findRoute(loop[0], code, code)?.from).toBe(0);
  });
});

it("every service can be planned from the first stop of each direction", () => {
  const known = new Set(stops.map((s) => s.code));
  for (const [service, routes] of Object.entries(busRoutes)) {
    for (const r of routes) {
      if (r.stops.length < 2 || !known.has(r.stops[0])) continue;
      const p = ridePlan(service, r.stops[0], r.stops[r.stops.length - 1])!;
      expect(p, service).not.toBeNull();
      const kms = p.legs[0].stops.map((s) => s.km);
      expect(kms, service).toEqual([...kms].sort((a, b) => a - b));
    }
  }
});

describe("a ride", () => {
  it("collects stops by location and ends where the rider gets off, with no finish bonus", () => {
    const stop = leg.stops[4];
    const events = Array.from({ length: 41 }, (_, i) => fix((stop.km * i) / 40, T0 + i * 15_000));
    const { trip, close } = ride([...events, { type: "endHere", now: T0 + 11 * MIN }]);
    expect(trip).toBeNull();
    expect(close!.finishBonus).toBe(false);
    expect(close!.entry).toMatchObject({ to: stop.name, legs: ["bus:154"], finished: false, ride: true, km: Math.round(stop.km * 10) / 10 });
    expect(close!.entry.points).toBe(Math.round(stop.km * 5) + 4 * 3 + 30);
  });

  it("does not move on with the clock", () => {
    const { trip } = ride([{ type: "tick", now: T0 + 60 * MIN }]);
    expect(trip!.legs[0].reached).toBe(0);
  });

  it("catches up after the phone was locked", () => {
    const i = leg.stops.findIndex((s) => s.km > 8);
    const { trip } = ride([fix(0.1, T0 + 10_000), fix(leg.stops[i].km, T0 + 30 * MIN)]);
    expect(trip!.legs[0].reached).toBe(i);
  });

  it("ignores a rider who is away from the route", () => {
    const { trip } = ride([fix(1, T0 + 3 * MIN), fix(3, T0 + 20 * MIN, 0.03)]);
    expect(trip!.legs[0].km).toBeCloseTo(1, 1);
  });

  it("ends by itself at the last stop, still with no bonus, and is not a finished trip", () => {
    const events = Array.from({ length: 200 }, (_, i) => fix(leg.km * ((i + 1) / 200), T0 + (i + 1) * 30_000));
    const { trip, close } = ride(events);
    expect(trip).toBeNull();
    expect(close!.entry).toMatchObject({ to: leg.towards, finished: false, ride: true });
    expect(close!.entry.points).toBe(rideReward(plan, emptyCollection()).points);
    expect(closeTrip(emptyCollection(), close!.entry, close!.finishBonus).badges).not.toContain("first");
  });

  it("called off before boarding leaves nothing", () => {
    const step = tripStep(startTrip(plan, leg.towards, T0, emptyCollection()), { type: "endHere", now: T0 });
    expect(step).toEqual({ trip: null, effects: [] });
    expect(isRide({ plan })).toBe(true);
  });

  it("boards once the bus has moved off along the route", () => {
    let s: BoardingState = {};
    for (let i = 0; i <= 8; i++) s = boardingStep(s, leg, fixAt(i * 0.03, T0 + i * 2000), T0 + i * 2000);
    expect(s.evidence?.kind).toBe("moving");
  });
});

describe("the way of a bus to the stop", () => {
  const code = ROUTE.stops[12];
  const way = wayIn("154", code)!;
  it("runs from the start of the route to the stop", () => {
    expect(way.stops.map((s) => s.code)).toEqual(ROUTE.stops.slice(0, 13));
    expect(way.km).toBeCloseTo(ROUTE.km[12] - ROUTE.km[0]);
    expect(wayIn("154", ROUTE.stops[0])).toBeNull();
    expect(wayIn("none", code)).toBeNull();
  });
  const place = (name: string, lat: number, lng: number, km: number) => ({ code: name, name, lat, lng, km });
  it("goes from the bus past the stops still to come, straight where the road is not known", () => {
    const line = { ...way, km: 3, stops: [place("a", 1.35, 103.8, 0), place("b", 1.35, 103.809, 1), place("c", 1.35, 103.818, 2), place("d", 1.359, 103.818, 3)] };
    const bus = { lat: 1.35, lng: 103.8135 };
    expect(wayAlong(line, bus, 1.5)).toEqual([bus, { lat: 1.35, lng: 103.818 }, { lat: 1.359, lng: 103.818 }]);
  });
  it("follows the road to the stop, from beside it", () => {
    const [from, to] = [way.stops[11], way.stops[12]];
    const road = roadBetween(from.code, to.code)!;
    const bus = { lat: road[0].lat + 0.0002, lng: road[0].lng };
    const line = wayAlong(way, bus, to.km - from.km)!;
    expect(line[0]).toEqual(bus);
    expect(line.at(-1)).toEqual({ lat: to.lat, lng: to.lng });
    expect(line.slice(-3, -1)).toEqual(road.slice(-2));
    // Joins the road ahead of the bus, on the road.
    expect(nearestTo(road, line[1])).toBeLessThan(0.003);
  });
  it("is not known for a bus far off its route, or too far back for the time it has", () => {
    const start = pointAtKm(way, 0.05);
    expect(wayAlong(way, { lat: start.lat + 0.05, lng: start.lng }, way.km)).toBeNull();
    expect(wayAlong(way, start, 0)).toBeNull();
  });
  it("goes on from any place along it", () => {
    const km = way.stops[11].km + 0.1;
    const at = pointAtKm(way, km);
    expect(busKm(way, at, way.km - km)).toBeCloseTo(km, 2);
    const line = wayFrom(way, at, km);
    expect(line[0]).toEqual(at);
    expect(lengthOf(line)).toBeLessThan(lengthOf(wayFrom(way, pointAtKm(way, km - 0.05), km - 0.05)));
    expect(wayFrom(way, pointAtKm(way, way.km), way.km).length).toBeLessThanOrEqual(2);
  });
  it("tells two passes of one road apart by the time left", () => {
    const at = (name: string, lng: number, km: number) => ({ code: name, name, lat: 1.35, lng, km });
    const back = { ...way, km: 6, stops: [at("a", 103.8, 0), at("b", 103.827, 3), at("a2", 103.8, 6)] };
    const bus = { lat: 1.35, lng: 103.809 };
    expect(wayAlong(back, bus, 5)).toHaveLength(3);
    expect(wayAlong(back, bus, 1)).toHaveLength(2);
  });
  it("is found along every route", () => {
    let missed = 0, all = 0;
    for (const [service, routes] of Object.entries(busRoutes).slice(0, 80)) {
      for (const route of routes) {
        const to = route.stops[Math.floor(route.stops.length / 2)];
        const leg = wayIn(service, to, route.stops[route.stops.length - 1]);
        if (!leg || leg.km < 1) continue;
        all++;
        const last = leg.stops.at(-2)!;
        const start = roadBetween(last.code, to)?.[0] ?? last;
        const gap = leg.km - last.km;
        const line = wayAlong(leg, start, gap);
        if (!line || lengthOf(line) > gap * 1.25 + 0.3) missed++;
      }
    }
    expect(all).toBeGreaterThan(80);
    expect(missed).toBe(0);
  });
});

describe("a ride on the map", () => {
  const roads = leg.stops.slice(1).map((s, i) => roadBetween(leg.stops[i].code, s.code));
  it("follows the road, with its stops on the line", () => {
    const line = legLine(leg);
    for (const p of roads.flatMap((r) => r ?? [])) expect(nearestTo(line, p)).toBeLessThan(0.02);
    expect(line.length).toBeGreaterThan(leg.stops.length);
    for (const s of leg.stops) {
      expect(nearestTo(line, stopOnLine(leg, s))).toBeLessThan(0.003);
      expect(distanceKm(stopOnLine(leg, s), s)).toBeLessThan(0.07);
    }
  });
  it("leaves a planned trip's line and stops as they came", () => {
    const planned = { ...leg, ride: undefined };
    expect(legLine(planned)).toEqual(leg.line.map(([lat, lng]) => ({ lat, lng })));
    expect(stopOnLine(planned, leg.stops[2])).toBe(leg.stops[2]);
  });
  it("finds the bus on the road, and off it by the straight line", () => {
    const at = (leg.stops[3].km + leg.stops[4].km) / 2;
    expect(rideKm(leg, pointAtKm(leg, at), leg.stops[3].km, 3)).toBeCloseTo(at, 2);
    const p = pointAtKm(leg, at);
    expect(rideKm(leg, { lat: p.lat + 0.05, lng: p.lng }, leg.stops[3].km, 3)).toBeNull();
  });
});
