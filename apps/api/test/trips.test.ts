import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TripPlan } from "@transport/shared";
import { directBuses, firstTrips, nextHours, pickPlans, tripPlans } from "@/lib/trips";
import fixture from "./fixtures/onemap-trip.json";

const LAGOON_VIEW = { lat: 1.31073, lng: 103.93299 };
const MACPHERSON_SPRING = { lat: 1.3237, lng: 103.8894 };

const plan = (minutes: number, ...services: string[]): TripPlan => ({
  minutes, walkMinutes: 0, changes: Math.max(0, services.length - 1),
  legs: services.map((service) => ({ mode: "bus" as const, service, towards: "", minutes, km: 1, line: [], stops: [] })),
});
const names = (plans: TripPlan[]) => plans.map((p) => p.legs.map((l) => l.service).join(">"));

describe("directBuses", () => {
  it("finds bus 43 from Lagoon View to MacPherson Spring, though the walk after it is longer", () => {
    const found = directBuses(LAGOON_VIEW, MACPHERSON_SPRING);
    expect(found.map((b) => b.service)).toEqual(expect.arrayContaining(["43", "155"]));
    expect(found.find((b) => b.service === "43")!.board.code).toBe("93049");
  });

  it("is quickest first, and empty where no bus goes", () => {
    const times = directBuses(LAGOON_VIEW, MACPHERSON_SPRING).map((b) => b.estimate);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(directBuses(LAGOON_VIEW, { lat: 1.2, lng: 103.6 })).toEqual([]);
  });
});

describe("pickPlans", () => {
  it("keeps the fastest of each choice, fastest first, without walk-only plans", () => {
    expect(names(pickPlans([plan(40, "43"), plan(35, "31", "13"), plan(38, "43"), plan(5)]))).toEqual(["31>13", "43"]);
    expect(pickPlans([plan(40, "43"), plan(38, "43")])[0].minutes).toBe(38);
  });

  it("boards the same bus where the walk is shorter, unless that is much slower", () => {
    const near = { ...plan(43, "43"), walkMinutes: 14 }, far = { ...plan(40, "43"), walkMinutes: 15 };
    expect(pickPlans([near, far])).toEqual([near]);
    expect(pickPlans([far, near])).toEqual([near]);
    expect(pickPlans([{ ...near, minutes: 46 }, far])).toEqual([far]);
  });

  it("drops trips far slower than the fastest", () => {
    expect(names(pickPlans([plan(30, "1"), plan(60, "2"), plan(61, "3")]))).toEqual(["1", "2"]);
  });

  it("keeps a slower direct bus when there are too many", () => {
    const many = Array.from({ length: 10 }, (_, i) => plan(30 + i, `${i}`, "x"));
    const kept = pickPlans([...many, plan(50, "43")]);
    expect(kept).toHaveLength(8);
    expect(names(kept).at(-1)).toBe("43");
  });
});

const sg = (day: number, time: string) => new Date(`2026-12-${day}T${time}:00+08:00`);

describe("firstTrips", () => {
  const at = (leave: string, p: TripPlan) => ({ ...p, leaveAt: sg(27, leave).getTime() });
  it("has the first of each choice, earliest first, without walks or very slow trips", () => {
    const found = [at("06:10", plan(40, "43")), at("05:50", plan(42, "43")), at("05:40", plan(50, "NE")), at("05:00", plan(20)), at("05:10", plan(90, "9"))];
    expect(firstTrips(found).map((p) => [p.legs[0].service, p.minutes])).toEqual([["NE", 50], ["43", 42]]);
    expect(firstTrips([])).toEqual([]);
  });
});

describe("nextHours", () => {
  const times = (now: Date) => nextHours(now).map((d) => d.toISOString());
  const morning = ["05:00", "05:30", "06:00", "07:00"];
  it("is the next morning, or this one when it is still to come", () => {
    expect(times(sg(26, "23:40"))).toEqual(morning.map((t) => sg(27, t).toISOString()));
    expect(times(sg(27, "00:30"))).toEqual(morning.map((t) => sg(27, t).toISOString()));
    expect(times(sg(27, "05:40"))).toEqual([sg(27, "06:00"), sg(27, "07:00"), sg(28, "05:00"), sg(28, "05:30")].map((d) => d.toISOString()));
  });
});

describe("tripPlans", () => {
  const NOON = sg(26, "12:00");
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const busLeg = fixture.plan.itineraries.flatMap((i) => i.legs as any[]).find((l) => l.mode === "BUS");
  const bus43 = { plan: { itineraries: [{ duration: busLeg.duration, walkTime: 0, legs: [{ ...busLeg, route: "43" }] }] } };
  const walk = { route_geometry: "wt~F_ojyRBYAAi@k", route_summary: { total_distance: 360 } };
  const atOrigin = (q: URLSearchParams) => q.get("start") === `${LAGOON_VIEW.lat},${LAGOON_VIEW.lng}`;

  beforeEach(() => {
    vi.stubEnv("ONEMAP_EMAIL", "");
    vi.stubEnv("ONEMAP_TOKEN", "test");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const stub = (answer: (q: URLSearchParams) => Response) =>
    vi.stubGlobal("fetch", vi.fn(async (url: URL) => answer(new URL(url).searchParams)));

  it("adds a direct bus OneMap left out, with the walks at both ends", async () => {
    stub((q) => json(q.get("routeType") === "walk" ? walk : q.get("end") === "1.3237,103.8894" ? fixture : bus43));
    const direct = (await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, NOON)).plans.find((p) => names([p])[0].split(">").includes("43"))!;
    expect(direct.changes).toBe(0);
    expect(direct.legs.at(-1)).toMatchObject({ mode: "walk", minutes: 5, km: 0.36, towards: "Destination" });
    expect(direct.minutes).toBe(direct.legs.reduce((n, l) => n + l.minutes, 0));
  });

  it("still answers when only one question is answered, and fails when none is", async () => {
    stub((q) => (q.get("mode") === "TRANSIT" && atOrigin(q) ? json(fixture) : json({}, 500)));
    expect((await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, NOON)).plans.length).toBeGreaterThan(0);
    stub(() => json({}, 500));
    await expect(tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, NOON)).rejects.toThrow("500");
  });

  const NONE = { error: "No route found between the specified locations" };
  const morning = (leave: Date) => ({
    plan: { itineraries: fixture.plan.itineraries.map((it, i) => ({ ...it, startTime: leave.getTime() + i * 60_000 })) },
  });

  it("offers the first trips of the morning when nothing runs", async () => {
    stub((q) => (q.get("time") === "05:00:00" ? json(morning(sg(27, "05:47"))) : json(NONE, 404)));
    for (const now of [sg(26, "23:40"), sg(27, "00:30"), sg(26, "15:00")]) {
      const { plans, later } = await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, now);
      expect(plans).toEqual([]);
      expect(later![0].leaveAt).toBe(sg(27, "05:47").getTime());
    }
  });

  it("looks later in the morning for buses that start late", async () => {
    stub((q) => (q.get("time") === "07:00:00" ? json(morning(sg(27, "07:20"))) : json(NONE, 404)));
    expect((await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(26, "23:40"))).later![0].leaveAt).toBe(sg(27, "07:20").getTime());
  });

  it("does not offer the first bus of the day as one for now", async () => {
    stub((q) => (q.get("routeType") === "pt" ? json(morning(sg(27, "05:47"))) : json(walk)));
    const before = await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(27, "04:30"));
    expect(before.plans).toEqual([]);
    expect(before.later!.length).toBeGreaterThan(0);
    expect((await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(27, "05:30"))).plans.length).toBeGreaterThan(0);
  });

  it("has nothing when no bus or train ever goes there, and fails when the morning cannot be asked about", async () => {
    stub(() => json(NONE, 404));
    expect(await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(26, "23:40"))).toEqual({ plans: [] });
    stub((q) => (/^0[567]:[03]0:00$/.test(q.get("time") ?? "") ? json({}, 500) : json(NONE, 404)));
    await expect(tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(26, "23:40"))).rejects.toThrow("500");
    stub(() => json({ error: "Not found" }, 404));
    await expect(tripPlans(LAGOON_VIEW, MACPHERSON_SPRING, sg(26, "23:40"))).rejects.toThrow("404");
  });
});
