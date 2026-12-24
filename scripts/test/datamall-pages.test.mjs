import { describe, it, expect } from "vitest";
import { fetchAllPages, toStop, buildRoutes, buildStopServices, checkCounts } from "../lib/datamall-pages.mjs";

const rows = (n) => Array.from({ length: n }, (_, i) => ({ i }));

describe("fetchAllPages", () => {
  it("stops after an empty page", async () => {
    const skips = [];
    const out = await fetchAllPages(async (skip) => {
      skips.push(skip);
      return skip < 1000 ? rows(500) : [];
    });
    expect(skips).toEqual([0, 500, 1000]);
    expect(out).toHaveLength(1000);
  });
  it("stops after a short page", async () => {
    const skips = [];
    const out = await fetchAllPages(async (skip) => {
      skips.push(skip);
      return skip < 1000 ? rows(500) : rows(37);
    });
    expect(skips).toEqual([0, 500, 1000]);
    expect(out).toHaveLength(1037);
  });
});

describe("toStop", () => {
  it("keeps code as string", () => {
    const s = toStop({ BusStopCode: "01012", Description: "Hotel Grand Pacific", RoadName: "Victoria St", Latitude: 1.29684, Longitude: 103.85253 });
    expect(s).toEqual({ code: "01012", name: "Hotel Grand Pacific", road: "Victoria St", lat: 1.29684, lng: 103.85253 });
  });
});

describe("buildRoutes", () => {
  it("lists each direction's stops in order", () => {
    const row = (Direction, StopSequence, BusStopCode, Distance) => ({ ServiceNo: "7", Direction, StopSequence, BusStopCode, Distance });
    expect(buildRoutes([row(1, 2, "01012", 0.4), row(2, 1, "01013", 0), row(1, 1, "01011", 0)])).toEqual({
      7: [{ stops: ["01011", "01012"], km: [0, 0.4] }, { stops: ["01013"], km: [0] }],
    });
  });
});

describe("buildStopServices", () => {
  it("dedupes and sorts", () => {
    expect(buildStopServices([
      { BusStopCode: "01012", ServiceNo: "7" },
      { BusStopCode: "01012", ServiceNo: "7" },
      { BusStopCode: "01012", ServiceNo: "2" },
    ])).toEqual({ "01012": ["2", "7"] });
  });
});

describe("checkCounts", () => {
  it("accepts a full data set", () => {
    expect(checkCounts(rows(5000), rows(30000))).toEqual({ ok: true });
  });
  it("accepts the exact minimums", () => {
    expect(checkCounts(rows(4000), rows(20000)).ok).toBe(true);
  });
  it("refuses too few stops", () => {
    const r = checkCounts(rows(3999), rows(30000));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/stops/);
  });
  it("refuses too few route rows", () => {
    const r = checkCounts(rows(5000), rows(19999));
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/route/);
  });
  it("refuses empty data", () => {
    expect(checkCounts([], []).ok).toBe(false);
  });
});
