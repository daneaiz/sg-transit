import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TripPlan } from "@transport/shared";
import { directBuses, pickPlans, tripPlans } from "@/lib/trips";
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

describe("tripPlans", () => {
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
    const direct = (await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING)).find((p) => names([p])[0].split(">").includes("43"))!;
    expect(direct.changes).toBe(0);
    expect(direct.legs.at(-1)).toMatchObject({ mode: "walk", minutes: 5, km: 0.36, towards: "Destination" });
    expect(direct.minutes).toBe(direct.legs.reduce((n, l) => n + l.minutes, 0));
  });

  it("still answers when only one question is answered, and fails when none is", async () => {
    stub((q) => (q.get("mode") === "TRANSIT" && atOrigin(q) ? json(fixture) : json({}, 500)));
    expect((await tripPlans(LAGOON_VIEW, MACPHERSON_SPRING)).length).toBeGreaterThan(0);
    stub(() => json({}, 500));
    await expect(tripPlans(LAGOON_VIEW, MACPHERSON_SPRING)).rejects.toThrow("500");
  });
});
