import { describe, it, expect } from "vitest";
import { inSingapore, nearestStops, searchStops, findStop } from "../src/stops";
import type { BusStop } from "../src/types";
import fixture from "./fixtures/stops.json";

const stops = fixture as BusStop[];

describe("stops", () => {
  it("searchStops exact code, trimmed", () => {
    expect(searchStops(stops, " 01012 ").map((s) => s.code)).toEqual(["01012"]);
  });
  it("4 digits is not a code match", () => {
    expect(searchStops(stops, "1012")).toEqual([]);
  });
  it("name matches before road matches, case-insensitive", () => {
    expect(searchStops(stops, "victoria").map((s) => s.code)).toEqual(["01012", "01013"]);
    expect(searchStops(stops, "RAFFLES").map((s) => s.code)).toEqual(["04168"]);
    expect(searchStops(stops, "int").map((s) => s.code)).toEqual(["59009", "84009"]);
    // "st": name matches (01013, 59009 "East") first, then road-only (01012); no duplicates
    expect(searchStops(stops, "st").map((s) => s.code)).toEqual(["01013", "59009", "01012"]);
  });
  it("respects limit and empty query", () => {
    expect(searchStops(stops, "int", 1)).toHaveLength(1);
    expect(searchStops(stops, "   ")).toEqual([]);
  });
  it("findStop", () => {
    expect(findStop(stops, "04168")?.name).toBe("Opp Raffles City");
    expect(findStop(stops, "99999")).toBeUndefined();
  });
  it("inSingapore", () => {
    expect(inSingapore({ lat: 37.785, lng: -122.406 })).toBe(false);
    expect(inSingapore({ lat: 1.3521, lng: 103.8198 })).toBe(true);
  });
  it("nearestStops sorted with km", () => {
    const here = { lat: 1.2968, lng: 103.8535 };
    const r = nearestStops(stops, here, 2);
    expect(r.map((s) => s.code)).toEqual(["01012", "01013"]);
    expect(r[0].km).toBeLessThan(r[1].km);
  });
});
