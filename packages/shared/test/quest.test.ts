import { describe, expect, it } from "vitest";
import {
  BADGES, POINTS, applyLeg, badgeLevel, catchUp, closeTrip, emptyCollection, estimatePlan, legAward, levelOf, planReward,
  rideKey, seenKey, stations, type Collection, type TripLeg, type TripLogEntry, type TripPlan, type TripStop,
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
/** The badges c is due, counting its totals from its trips. */
const earned = (c: Partial<Collection>) => catchUp({ ...emptyCollection(), ...c, totals: undefined }).badges;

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

const many = (n: number, over: Partial<TripLogEntry> = {}) => Array.from({ length: n }, () => entry(over));
const keys = (mode: string, n: number) => Array.from({ length: n }, (_, i) => `${mode}:${i}`);
/** A time on 5 January 2026 in Singapore, or `day` days later. */
const sg = (time: string, day = 0) => Date.parse(`2026-01-05T${time}:00+08:00`) + day * 86_400_000;

describe("BADGES", () => {
  it("keeps the ids of the first six badges, which are saved on phones", () => {
    const ids = BADGES.map((b) => b.id);
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
    expect(ids).toEqual(expect.arrayContaining(["first", "explore", "line", "both", "km50", "regular"]));
  });

  it("earns nothing from an empty collection", () => {
    expect(earned({})).toEqual([]);
  });

  it("applies each threshold", () => {
    expect(earned({ seen: keys("bus", 24), km: 49.9, trips: many(4) })).toEqual(["first"]);
    expect(earned({ seen: keys("bus", 25) })).toEqual(["explore"]);
    expect(earned({ seen: keys("bus", 500) })).toEqual(["explore", "explore:2", "explore:3"]);
    expect(earned({ rode: keys("bus", 9) })).toEqual([]);
    expect(earned({ rode: keys("bus", 50) })).toEqual(["buff", "buff:2"]);
    expect(earned({ km: 50 })).toEqual(["km50"]);
    expect(earned({ km: 1000 })).toEqual(["km50", "km50:2", "km50:3"]);
    expect(earned({ trips: many(5) })).toEqual(["first", "regular"]);
    expect(earned({ trips: many(50) })).toEqual(["first", "regular", "regular:2"]);
  });

  it("counts MRT lines, not LRT", () => {
    expect(earned({ rode: ["mrt:EW"] })).toEqual(["line"]);
    expect(earned({ rode: ["mrt:EW", "mrt:NS", "mrt:BP"] })).toEqual(["line"]);
    expect(earned({ rode: ["NS", "EW", "NE", "CC", "DT", "TE"].map((l) => `mrt:${l}`) })).toEqual(["line", "line:2", "line:3"]);
  });

  it("counts no trip that earned no points", () => {
    const trip = entry({ at: sg("05:00"), legs: ["bus:10", "mrt:EW"], points: 0, km: 30, noPoints: true });
    let c = emptyCollection();
    for (let n = 0; n < 5; n++) c = closeTrip(c, trip, false);
    expect(c.badges).toEqual([]);
    expect(c.totals).toEqual(emptyCollection().totals);
  });

  it("needs one finished trip with both bus and MRT", () => {
    const both = ["bus:10", "mrt:EW"];
    expect(earned({ trips: [entry({ legs: both })] })).toContain("both");
    expect(earned({ trips: [entry({ legs: both, finished: false })] })).not.toContain("both");
    expect(earned({ trips: [entry(), entry({ legs: ["mrt:EW"] })] })).not.toContain("both");
  });

  it("takes the best single trip for changes and distance", () => {
    expect(earned({ trips: [entry({ legs: ["bus:1", "bus:2", "bus:3"] })] })).toEqual(["first", "quick", "quick:2"]);
    expect(earned({ trips: [entry({ km: 19.9 }), entry({ km: 9 })] })).toEqual(["first", "haul"]);
  });

  it("counts rides with no destination", () => {
    expect(earned({ trips: many(10, { finished: false, ride: true }) })).toEqual(["free", "free:2"]);
  });

  it.each([
    ["03:59", ["owl"]], ["04:00", ["early"]], ["06:59", ["early"]], ["07:00", []], ["21:59", []], ["22:00", ["owl"]], ["00:30", ["owl"]],
  ])("a trip started at %s in Singapore earns %j", (time, want) => {
    expect(earned({ trips: [entry({ at: sg(time) })] })).toEqual(["first", ...want]);
  });

  it("counts days once each, by the day in Singapore", () => {
    const daily = (n: number) => Array.from({ length: n }, (_, i) => entry({ at: sg("00:30", n - i), finished: false }))
      .flatMap((e) => [{ ...e, at: e.at + 12 * 3600_000 }, e]);
    expect(earned({ trips: daily(6) })).not.toContain("rain");
    expect(earned({ trips: daily(7) })).toContain("rain");
    expect(catchUp({ ...emptyCollection(), trips: daily(7), totals: undefined }).totals.days).toBe(7);
  });

  it("gives the airport to those who arrive there, not to those who board there", () => {
    const award = (seenAdd: string[]) =>
      ({ km: 1, distancePoints: 0, newStops: [], firstRide: false, change: false, points: 0, seenAdd, rideKey: "mrt:EW", mode: "mrt" as const });
    const after = (...stops: string[]) => closeTrip(applyLeg(emptyCollection(), award(stops)), entry(), false).badges;
    expect(after("mrt:Expo", "mrt:Changi Airport")).toContain("fly");
    expect(after("mrt:Changi Airport", "mrt:Expo")).not.toContain("fly");
    expect(after("mrt:Bayfront", "mrt:Gardens By The Bay")).toContain("tree");
  });

  it("names stations that exist", () => {
    const names = stations.map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(["Changi Airport", "Gardens By The Bay"]));
  });

  it("badgeLevel is the highest level held", () => {
    const km = BADGES.find((b) => b.id === "km50")!;
    expect([[], ["km50"], ["km50", "km50:2"], ["km50", "km50:2", "km50:3"], ["regular:2"]].map((k) => badgeLevel(km, k)))
      .toEqual([0, 1, 2, 3, 0]);
  });
});

describe("catchUp", () => {
  const { totals: _, ...old } = { ...emptyCollection(), badges: ["first", "km50"], trips: many(12) };

  it("counts totals from the log of a collection saved before there were any, and keeps its badges", () => {
    const c = catchUp(old);
    expect(c.totals.finished).toBe(12);
    expect(c.badges).toEqual(["first", "regular", "km50"]);
  });

  it("leaves totals alone once there are some, though the log is shorter", () => {
    let c = emptyCollection();
    for (let n = 0; n < 210; n++) c = closeTrip(c, entry(), false);
    expect(c.trips).toHaveLength(200);
    expect(catchUp(c)).toEqual(c);
    expect(c.totals.finished).toBe(210);
    expect(c.badges).toContain("regular:3");
  });
});

describe("levelOf", () => {
  it("steps every 300 points", () => {
    expect(levelOf(0)).toEqual({ level: 1, into: 0, toNext: 300 });
    expect(levelOf(300)).toEqual({ level: 2, into: 0, toNext: 300 });
    expect(levelOf(650)).toEqual({ level: 3, into: 50, toNext: 250 });
  });
});
