import { describe, expect, it } from "vitest";
import {
  BADGES, POINTS, applyLeg, closeTrip, emptyCollection, estimatePlan, legAward, levelOf, planReward,
  rideKey, seenKey, type Collection, type TripLeg, type TripLogEntry, type TripPlan, type TripStop,
} from "../src";

const stop = (code: string, km: number, name = `Stop ${code}`): TripStop => ({ code, name, lat: 1.35, lng: 103.9, km });
const leg = (mode: TripLeg["mode"], service: string, stops: TripStop[]): TripLeg => ({
  mode, service, stops, towards: stops[stops.length - 1].name, minutes: 10, km: stops[stops.length - 1].km, line: [],
});

// 18 stops, 5.8 km end to end
const bus = leg("bus", "10", Array.from({ length: 18 }, (_, i) =>
  stop(String(75009 + i), i === 17 ? 5.8 : i * 0.3)));
const mrt = leg("mrt", "EW", [
  stop("EW2", 0, "Tampines"), stop("EW4", 2, "Tanah Merah"), stop("EW8", 5.2, "Paya Lebar"),
]);
const walk = leg("walk", "", [stop("", 0, "Start"), stop("", 0.2, "End")]);
const none = new Set<string>();

const entry = (over: Partial<TripLogEntry> = {}): TripLogEntry => ({
  at: 1, to: "Paya Lebar", legs: ["bus:10"], km: 5.8, points: 100, finished: true, noPoints: false, ...over,
});
const collection = (over: Partial<Collection> = {}): Collection => ({ ...emptyCollection(), ...over });
const earned = (c: Collection) => BADGES.filter((b) => b.test(c)).map((b) => b.id);

describe("keys", () => {
  it("identifies bus stops by code and stations by name", () => {
    expect(seenKey(bus, stop("08031", 0))).toBe("bus:08031");
    expect(seenKey(mrt, stop("EW8", 0, "Paya Lebar"))).toBe("mrt:Paya Lebar");
    expect(rideKey(bus)).toBe("bus:10");
    expect(rideKey(mrt)).toBe("mrt:EW");
  });
});

describe("legAward", () => {
  it("awards a whole bus leg", () => {
    const a = legAward(bus, 17, none, none, false);
    expect(a).toMatchObject({ km: 5.8, distancePoints: 29, firstRide: true, change: false,
      points: 29 + 51 + 30, rideKey: "bus:10", mode: "bus" });
    expect(a.newStops).toHaveLength(17);
    expect(a.newStops).not.toContain("bus:75009");
    expect(a.seenAdd).toHaveLength(18);
    expect(a.seenAdd).toContain("bus:75009");
  });

  it("awards only as far as reached", () => {
    const a = legAward(bus, 4, none, none, false);
    expect(a.km).toBe(bus.stops[4].km);
    expect(a.newStops).toHaveLength(4);
    expect(a.seenAdd).toHaveLength(5);
  });

  it("awards MRT distance at 2 points per km", () => {
    const a = legAward(mrt, 2, none, none, false);
    expect(a.distancePoints).toBe(10);
    expect(a.mode).toBe("mrt");
  });

  it("counts an interchange once across lines", () => {
    const first = legAward(mrt, 2, none, none, false);
    const circle = leg("mrt", "CC", [stop("CC8", 0, "Dakota"), stop("CC9", 1, "Paya Lebar")]);
    const second = legAward(circle, 1, new Set(first.seenAdd), none, true);
    expect(second.newStops).toEqual([]);
    expect(second.seenAdd).toContain("mrt:Paya Lebar");
  });

  it("counts a stop code repeated in one leg once", () => {
    const loop = leg("bus", "155", [
      stop("10000", 0), stop("20000", 1), stop("30000", 2), stop("20000", 3), stop("10000", 4),
    ]);
    const a = legAward(loop, 4, none, none, false);
    expect(a.newStops).toEqual(["bus:20000", "bus:30000"]);
    expect(a.seenAdd).toEqual(["bus:10000", "bus:20000", "bus:30000"]);
  });

  it("adds the change bonus and skips what is already collected", () => {
    const seen = new Set([seenKey(bus, bus.stops[1])]);
    const a = legAward(bus, 17, seen, new Set(["bus:10"]), true);
    expect(a.newStops).toHaveLength(16);
    expect(a.firstRide).toBe(false);
    expect(a.change).toBe(true);
    expect(a.points).toBe(29 + 16 * POINTS.newStop + POINTS.change);
  });
});

describe("planReward", () => {
  const plan: TripPlan = { minutes: 30, walkMinutes: 6, changes: 1, legs: [walk, bus, walk, mrt, walk] };

  it("totals the points and counts what is new", () => {
    expect(planReward(plan, emptyCollection())).toEqual({ points: 226, newStops: 19, firstRides: 2 });
  });

  it("does not count a stop or service twice, or one already collected", () => {
    const twice = { ...plan, legs: [bus, bus] };
    expect(planReward(twice, emptyCollection())).toMatchObject({ newStops: 17, firstRides: 1 });
    const c = collection({ seen: bus.stops.map((s) => seenKey(bus, s)), rode: ["bus:10"] });
    expect(planReward(twice, c)).toMatchObject({ newStops: 0, firstRides: 0 });
  });
});

describe("estimatePlan", () => {
  const plan: TripPlan = { minutes: 30, walkMinutes: 6, changes: 1, legs: [walk, bus, walk, mrt, walk] };

  it("lists what riding the whole plan would earn", () => {
    expect(estimatePlan(plan, emptyCollection())).toEqual([
      { label: "5.8 km by bus", points: 29 },
      { label: "5.2 km by MRT", points: 10 },
      { label: "New stops and stations", points: 19 * 3 },
      { label: "First rides", points: 60 },
      { label: "Change", points: 20 },
      { label: "Finish the trip", points: 50 },
    ]);
  });

  it("omits rows worth nothing", () => {
    const c = collection({
      seen: [...bus.stops.map((s) => seenKey(bus, s))], rode: ["bus:10"],
    });
    expect(estimatePlan({ ...plan, changes: 0, legs: [walk, bus] }, c)).toEqual([
      { label: "5.8 km by bus", points: 29 },
      { label: "Finish the trip", points: 50 },
    ]);
  });

  it("counts changes and does not repeat a first ride or stop within the plan", () => {
    const rows = estimatePlan({ ...plan, changes: 2, legs: [bus, bus, bus] }, emptyCollection());
    expect(rows).toEqual([
      { label: "17.4 km by bus", points: 87 },
      { label: "New stops and stations", points: 51 },
      { label: "First ride", points: 30 },
      { label: "2 changes", points: 40 },
      { label: "Finish the trip", points: 50 },
    ]);
  });
});

describe("applyLeg", () => {
  it("adds points, km, stops and rides without duplicates or mutation", () => {
    const start = collection({ points: 5, km: 0.14, seen: ["bus:75009"], rode: ["bus:10"] });
    const a = legAward(bus, 17, new Set(start.seen), new Set(start.rode), false);
    const next = applyLeg(start, a);
    expect(next.points).toBe(5 + a.points);
    expect(next.km).toBe(5.9);
    expect(next.seen).toHaveLength(18);
    expect(next.rode).toEqual(["bus:10"]);
    expect(start.seen).toEqual(["bus:75009"]);
  });
});

describe("closeTrip", () => {
  it("adds the finish bonus only when asked", () => {
    const c = collection({ points: 100 });
    expect(closeTrip(c, entry(), true).points).toBe(150);
    expect(closeTrip(c, entry({ finished: false }), false).points).toBe(100);
  });

  it("adds no points for a noPoints trip", () => {
    const next = closeTrip(collection({ points: 100 }), entry({ points: 0, noPoints: true }), false);
    expect(next.points).toBe(100);
    expect(next.trips).toHaveLength(1);
  });

  it("keeps the newest 200 trips first", () => {
    let c = emptyCollection();
    for (let at = 1; at <= 201; at++) c = closeTrip(c, entry({ at }), false);
    expect(c.trips).toHaveLength(200);
    expect(c.trips[0].at).toBe(201);
    expect(c.trips[199].at).toBe(2);
  });

  it("recomputes badges and never takes one away", () => {
    let c = closeTrip(emptyCollection(), entry(), false);
    expect(c.badges).toEqual(["first"]);
    for (let at = 0; at < 200; at++) c = closeTrip(c, entry({ finished: false }), false);
    expect(c.badges).toEqual(["first"]);
  });
});

describe("BADGES", () => {
  it("has the six badges", () => {
    expect(BADGES.map((b) => b.id)).toEqual(["first", "explore", "line", "both", "km50", "regular"]);
  });

  it("earns nothing from an empty collection", () => {
    expect(earned(emptyCollection())).toEqual([]);
  });

  it("applies each threshold", () => {
    const seen = (n: number) => Array.from({ length: n }, (_, i) => `bus:${i}`);
    const trips = (n: number) => Array.from({ length: n }, () => entry());
    expect(earned(collection({ seen: seen(24), km: 49.9, trips: trips(4) }))).toEqual(["first"]);
    expect(earned(collection({ seen: seen(25) }))).toEqual(["explore"]);
    expect(earned(collection({ rode: ["mrt:EW"] }))).toEqual(["line"]);
    expect(earned(collection({ km: 50 }))).toEqual(["km50"]);
    expect(earned(collection({ trips: trips(5) }))).toEqual(["first", "regular"]);
  });

  it("counts no trip that earned no points", () => {
    const trip = entry({ legs: ["bus:10", "mrt:EW"], points: 0, noPoints: true });
    let c = emptyCollection();
    for (let at = 0; at < 5; at++) c = closeTrip(c, trip, false);
    expect(c.badges).toEqual([]);
  });

  it("needs one finished trip with both bus and MRT", () => {
    const both = ["bus:10", "mrt:EW"];
    expect(earned(collection({ trips: [entry({ legs: both })] }))).toContain("both");
    expect(earned(collection({ trips: [entry({ legs: both, finished: false })] }))).not.toContain("both");
    expect(earned(collection({ trips: [entry(), entry({ legs: ["mrt:EW"] })] }))).not.toContain("both");
  });
});

describe("levelOf", () => {
  it("steps every 300 points", () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, toNext: 300 });
    expect(levelOf(300)).toEqual({ level: 2, into: 0, toNext: 300 });
    expect(levelOf(650)).toEqual({ level: 3, into: 50, toNext: 250 });
  });
});
