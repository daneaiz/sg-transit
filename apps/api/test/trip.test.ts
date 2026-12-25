import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/onemap/trip/route";
import { decodePolyline, parseTripPlans, planTrips } from "@/lib/onemap";
import fixture from "./fixtures/onemap-trip.json";

const copy = () => structuredClone(fixture) as any;
const busLeg = (json: any, i: number) => json.plan.itineraries[i].legs.find((l: any) => l.mode === "BUS");

/** Encodes points the way OneMap's legGeometry does, for hand-made route lines. */
function encode(points: [number, number][]) {
  let out = "";
  const prev = [0, 0];
  for (const p of points) {
    p.forEach((deg, i) => {
      const e = Math.round(deg * 1e5);
      let v = e - prev[i];
      prev[i] = e;
      v = v < 0 ? ~(v << 1) : v << 1;
      for (; v >= 0x20; v >>= 5) out += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      out += String.fromCharCode(v + 63);
    });
  }
  return out;
}

describe("decodePolyline", () => {
  it("decodes Google's documented example", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453],
    ]);
  });
});

describe("parseTripPlans", () => {
  const plans = parseTripPlans(fixture);

  it("maps the fixture to 3 plans", () => {
    expect(plans).toHaveLength(3);
    expect(plans[0].legs.map((l) => l.mode)).toEqual(["walk", "bus", "walk", "mrt"]);
    expect(plans[0].legs.map((l) => l.service)).toEqual(["", "33", "", "EW"]);
    expect(plans[2].legs.filter((l) => l.mode === "bus").map((l) => [l.service, l.stops.length])).toEqual([["15", 21]]);
    expect(plans[0]).toMatchObject({ minutes: 22, walkMinutes: 3, changes: 1 });
  });

  it("keeps stop codes and tidies station names", () => {
    const [, bus, walk, mrt] = plans[0].legs;
    expect(bus.stops[0]).toMatchObject({ code: "83151", name: "Parkway East Hosp" });
    expect(bus.towards).toBe("Kembangan Stn");
    expect(walk.stops.map((s) => s.name)).toEqual(["Kembangan Stn", "Kembangan"]);
    expect(mrt.stops[0]).toMatchObject({ code: "EW6", name: "Kembangan" });
    expect(mrt.stops.at(-1)).toMatchObject({ code: "EW2", name: "Tampines" });
    expect(mrt.towards).toBe("Tampines");
    expect(plans[0].legs[0].stops[0].name).toBe("Origin");
  });

  it("keeps a leading zero on a bus stop code", () => {
    const json = copy();
    busLeg(json, 0).from.stopCode = "01012";
    expect(parseTripPlans(json)[0].legs[1].stops[0].code).toBe("01012");
  });

  it("measures each stop along the leg", () => {
    parseTripPlans(fixture).forEach((plan, i) =>
      plan.legs.forEach((leg, j) => {
        expect(leg.km).toBeCloseTo(fixture.plan.itineraries[i].legs[j].distance / 1000, 6);
        expect(leg.stops[0].km).toBe(0);
        leg.stops.slice(1).forEach((s, k) => expect(s.km).toBeGreaterThanOrEqual(leg.stops[k].km));
        expect(Math.abs(leg.stops.at(-1)!.km - leg.km)).toBeLessThan(0.01);
      }),
    );
  });

  it("does not jump to a later pass of a loop", () => {
    const json = copy();
    const leg = busLeg(json, 2);
    // Out along one road, then back past the same spot slightly closer to the middle stop.
    const at = (lat: number, lng: number, stopCode: string) => ({ name: "X", stopCode, lat, lon: lng });
    leg.legGeometry.points = encode([[1.3, 103.9], [1.3, 103.91], [1.3002, 103.91], [1.3002, 103.9]]);
    leg.from = at(1.3, 103.9, "00001");
    leg.intermediateStops = [at(1.30012, 103.905, "00002")];
    leg.to = at(1.3002, 103.9, "00003");
    leg.distance = 2000;
    const stops = parseTripPlans(json)[2].legs[1].stops;
    expect(stops[1].km).toBeLessThan(0.6);
    expect(stops[2].km).toBeCloseTo(2, 6);
  });

  it("reads LRT, which OneMap reports as TRAM, as a train on its line", () => {
    const lrt = copy();
    const leg = lrt.plan.itineraries[1].legs.find((l: any) => l.mode === "SUBWAY") ?? busLeg(lrt, 1);
    Object.assign(leg, { mode: "TRAM", route: "BP" });
    leg.from = { ...leg.from, stopCode: "BP6", name: "BUKIT PANJANG LRT STATION" };
    leg.to = { ...leg.to, stopCode: "BP13", name: "SENJA LRT STATION" };
    leg.intermediateStops = [];
    const plans = parseTripPlans(lrt);
    expect(plans).toHaveLength(3);
    const train = plans[1].legs.find((l) => l.service === "BP")!;
    expect(train).toMatchObject({ mode: "mrt", service: "BP", towards: "Senja" });
    expect(train.stops.map((s) => s.name)).toEqual(["Bukit Panjang", "Senja"]);
  });

  it("drops only the plans it cannot use", () => {
    const ferry = copy();
    busLeg(ferry, 1).mode = "FERRY";
    expect(parseTripPlans(ferry)).toHaveLength(2);

    const noCode = copy();
    delete busLeg(noCode, 1).from.stopCode;
    expect(parseTripPlans(noCode)).toHaveLength(2);

    const noLine = copy();
    busLeg(noLine, 1).legGeometry.points = "";
    expect(parseTripPlans(noLine)).toHaveLength(2);

    for (const legs of [undefined, null, "oops"]) {
      const malformed = copy();
      malformed.plan.itineraries[1].legs = legs;
      expect(parseTripPlans(malformed)).toHaveLength(2);
    }

    const all = copy();
    for (const it of all.plan.itineraries) it.legs[0].mode = "OTHER";
    expect(parseTripPlans(all)).toEqual([]);
    expect(parseTripPlans({})).toEqual([]);
  });
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const req = (qs: string) => new Request(`http://localhost/api/onemap/trip${qs}`);
const OK = "?from=1.314511,103.909976&to=1.354,103.943";

describe("OneMap trip requests", () => {
  beforeEach(() => {
    vi.stubEnv("ONEMAP_EMAIL", "");
    vi.stubEnv("ONEMAP_TOKEN", "test");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("asks for 3 itineraries leaving now, in Singapore time", async () => {
    const f = vi.fn().mockResolvedValue(json(fixture));
    vi.stubGlobal("fetch", f);
    await planTrips({ lat: 1.31, lng: 103.9 }, { lat: 1.35, lng: 103.94 }, new Date("2026-12-31T17:05:09Z"));
    const q = new URL(f.mock.calls[0][0]).searchParams;
    expect(Object.fromEntries(q)).toEqual({
      start: "1.31,103.9",
      end: "1.35,103.94",
      routeType: "pt",
      date: "01-01-2027",
      time: "01:05:09",
      mode: "TRANSIT",
      maxWalkDistance: "1000",
      numItineraries: "3",
    });
  });

  it("400s on a missing point or one outside Singapore", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    for (const qs of ["", "?from=0,0&to=1.354,103.943", "?from=1.31,103.9", "?from=1.31,103.9&to=0,0"]) {
      expect((await GET(req(qs))).status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });

  it("returns plans with cache headers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => json(fixture)));
    const r = await GET(req(OK));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=60");
    expect((await r.json()).plans).toHaveLength(3);
  });

  it("502s (no-store) when OneMap fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({}, 500)));
    const r = await GET(req(OK));
    expect(r.status).toBe(502);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ error: "Trip planning is unavailable right now." });
  });
});
