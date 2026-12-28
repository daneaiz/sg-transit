import { describe, expect, it } from "vitest";
import { bestBuses, busRoutes, findRoute, placesAlong, stops, stopServices } from "../src";

describe("bestBuses", () => {
  const bus = (service: string, minutes: number, walkKm: number) => ({ service, to: "", minutes, off: { code: "", name: "" }, walkKm });
  const best = (...buses: ReturnType<typeof bus>[]) => {
    const { fastest, leastWalk } = bestBuses(buses);
    return [fastest.map((b) => b.service), leastWalk.map((b) => b.service)];
  };
  it("finds the fastest with its walk, and the one with the least walking", () => {
    expect(best(bus("265", 2, 0.26), bus("86", 4, 0.22), bus("138", 4, 0.22), bus("138M", 7, 0.14))).toEqual([["265"], ["138M"]]);
    expect(best(bus("1", 3, 0.29), bus("2", 4, 0.02))).toEqual([["2"], ["2"]]);
  });
  it("names all that are as good", () => {
    expect(best(bus("1", 3, 0.1), bus("2", 3, 0.1), bus("3", 8, 0.2))).toEqual([["1", "2"], ["1", "2"]]);
  });
  it("names none where there is nothing to choose", () => {
    expect(best(bus("1", 3, 0.1))).toEqual([[], []]);
    expect(best(bus("1", 3, 0.1), bus("2", 3, 0.12))).toEqual([[], []]);
  });
});

describe("placesAlong", () => {
  // Opp MacPherson Stn Exit D.
  const along = placesAlong("70201");
  it("finds food, malls and stations, the quickest first", () => {
    for (const kind of ["food", "mall", "station"]) expect(along.some((p) => p.kind === kind)).toBe(true);
    const minutes = along.map((p) => p.minutes);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
  });
  it("names buses that call at the stop, and go on to where to get off", () => {
    for (const { buses } of along) {
      expect(new Set(buses.map((b) => b.service)).size).toBe(buses.length);
      for (const b of buses) {
        expect(stopServices["70201"]).toContain(b.service);
        const route = busRoutes[b.service].find((r) => r.stops.at(-1) === b.to && r.stops.indexOf("70201") >= 0)!;
        expect(route.stops.lastIndexOf(b.off.code)).toBeGreaterThan(route.stops.indexOf("70201"));
        expect(b.walkKm).toBeLessThanOrEqual(0.3);
        // The bus's own page can be opened with these.
        expect(findRoute(b.service, "70201", b.to)?.route.stops).toContain(b.off.code);
      }
    }
  });
  it("puts the bus with the least walking first, then the quickest", () => {
    // Ang Mo Kio Int.
    const { buses } = placesAlong("54009").find((p) => p.name === "Broadway Plaza")!;
    expect(buses.map((b) => b.service)).toEqual(["138M", "86", "138", "265"]);
  });
  it("gives the time of the quickest way there, with the walk", () => {
    // MacPherson Stn Exit C: some buses ride a minute less than 28 but leave 300 m to walk.
    const { minutes, buses } = placesAlong("70251").find((p) => p.name === "Bartley")!;
    expect(buses[0]).toMatchObject({ service: "28", minutes: 10 });
    expect(Math.min(...buses.map((b) => b.minutes))).toBe(9);
    expect(minutes).toBe(11);
    for (const p of along) expect(p.minutes).toBeGreaterThanOrEqual(Math.min(...p.buses.map((b) => b.minutes)));
  });
  it("leaves out what is there already", () => expect(along.some((p) => p.name === "MacPherson")).toBe(false));
  it("lists a place once", () => {
    const keys = along.filter((p) => p.kind === "station").map((p) => p.name);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("has nothing for a stop it does not know", () => expect(placesAlong("00000")).toEqual([]));
  it("has something from nearly every stop with buses", () => {
    const some = stops.filter((s, i) => i % 25 === 0 && (stopServices[s.code] ?? []).length > 0);
    expect(some.filter((s) => placesAlong(s.code).length > 0).length / some.length).toBeGreaterThan(0.9);
  });
});
