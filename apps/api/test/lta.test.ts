import { describe, expect, it } from "vitest";
import { compareService } from "@transport/shared";
import { normaliseAlerts, normaliseArrivals } from "@/lib/lta";
import full from "./fixtures/arrival-83139.json";
import sparse from "./fixtures/arrival-01012-sparse.json";
import normal from "./fixtures/alerts-normal.json";
import disrupted from "./fixtures/alerts-disrupted.json";

const t = "2026-12-20T00:00:00Z";

describe("normaliseArrivals", () => {
  it("keeps each service's destination stop code as a string", () => {
    const r = normaliseArrivals(full, t);
    expect(r.services.find((s) => s.service === "15")?.destination).toBe("77009");
    expect(r.services.find((s) => s.service === "961M")?.destination).toBe("28009");
  });
  it("drops empty NextBus entries", () => {
    const r = normaliseArrivals(sparse, t);
    expect(r.stop).toBe("01012");
    expect(r.fetchedAt).toBe(t);
    expect(r.services[0].next).toHaveLength(1);
  });
  it("leaves out the place of a bus that is not tracked", () => {
    const bus = (Latitude?: string, Longitude?: string) => normaliseArrivals(
      { Services: [{ ServiceNo: "7", NextBus: { EstimatedArrival: "2026-12-20T23:10:00+08:00", Latitude, Longitude } }] }, t,
    ).services[0].next[0];
    expect(bus("1.3", "103.9")).toMatchObject({ lat: 1.3, lng: 103.9 });
    for (const b of [bus("0.0", "0.0"), bus("", ""), bus(), bus("x", "y")]) expect(b).not.toHaveProperty("lat");
  });
  it("sorts services and maps fields", () => {
    const r = normaliseArrivals(full, t);
    expect(r.services.length).toBeGreaterThanOrEqual(3);
    expect(r.services.map((s) => s.service)).toEqual([...r.services.map((s) => s.service)].sort(compareService));
    const s15 = r.services.find((s) => s.service === "15")!;
    expect(s15.operator).toBe("GAS");
    expect(s15.next[0]).toEqual({ eta: "2026-12-20T16:41:48+08:00", load: "SEA", wheelchair: true, type: "SD", lat: 1.3154918333333334, lng: 103.9059125 });
    expect(s15.next[2].wheelchair).toBe(false);
  });
});

describe("normaliseAlerts", () => {
  it("normal", () => {
    expect(normaliseAlerts(normal, t)).toEqual({ status: "normal", lines: [], message: "", fetchedAt: t });
  });
  it("throws on an unexpected envelope or status", () => {
    expect(() => normaliseAlerts({}, t)).toThrow();
    expect(() => normaliseAlerts({ value: {} }, t)).toThrow();
    expect(() => normaliseAlerts({ value: { Status: 3 } }, t)).toThrow();
  });
  it("disrupted", () => {
    const r = normaliseAlerts(disrupted, t);
    expect(r).toMatchObject({ status: "disrupted", lines: ["NEL"] });
    expect(r.message).toContain("signalling fault");
  });
});
