import { describe, it, expect } from "vitest";
import { fetchAllPages, toStop, buildStopServices } from "../lib/datamall-pages.mjs";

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

describe("buildStopServices", () => {
  it("dedupes and sorts", () => {
    expect(buildStopServices([
      { BusStopCode: "01012", ServiceNo: "7" },
      { BusStopCode: "01012", ServiceNo: "7" },
      { BusStopCode: "01012", ServiceNo: "2" },
    ])).toEqual({ "01012": ["2", "7"] });
  });
});
