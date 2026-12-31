import { describe, expect, it } from "vitest";
import { busRoutes, findRoute, placesAlong, placesSoon, stops, stopServices } from "../src";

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

describe("placesSoon", () => {
  const stop = "70251", now = Date.parse("2026-12-31T10:00:00+08:00");
  const along = placesAlong(stop);
  const due = (service: string, ...minutes: number[]) => ({
    service, operator: "SBST",
    next: minutes.map((m) => ({ eta: new Date(now + m * 60000).toISOString(), load: "SEA" as const, wheelchair: true, type: "SD" as const })),
  });
  const bartley = (live: ReturnType<typeof due>[]) => placesSoon(stop, along, live, now).find((p) => p.name === "Bartley")!;
  const plain = along.find((p) => p.name === "Bartley")!;
  const by28 = plain.buses.find((b) => b.service === "28")!;
  const with28 = by28.minutes + by28.walkKm * 13;

  it("adds the wait for the bus", () => {
    expect(bartley([due("28", 7, 20)]).minutes).toBe(Math.ceil(7 + with28));
    expect(bartley([due("28", 1)]).minutes).toBe(Math.ceil(with28)); // "Arr" on the Stop screen
  });
  it("goes by the bus that gets there first, and puts the soonest at the stop first", () => {
    const other = plain.buses.find((b) => b.service !== "28")!.service;
    const place = bartley([due("28", 30), due(other, 2)]);
    expect(place.buses.slice(0, 2).map((b) => b.service)).toEqual([other, "28"]);
    expect(place.minutes).toBeLessThan(30);
    expect(place.buses).toHaveLength(plain.buses.length);
  });
  it("skips a bus that has left", () => expect(bartley([due("28", -5, 6)]).minutes).toBe(Math.ceil(6 + with28)));
  it("leaves out a bus that turns back before the place", () => {
    const { route, from } = findRoute("28", stop, by28.to)!;
    const live = { ...due("28", 5), destination: route.stops[from + 1] };
    expect(bartley([live]).minutes).toBeNull();
  });
  it("lists the soonest reached first, and places with no bus due last", () => {
    const minutes = placesSoon(stop, along, [due("28", 12), due("24", 3)], now).map((p) => p.minutes ?? Infinity);
    expect(minutes).toContain(Infinity);
    expect(minutes).toEqual([...minutes].sort((a, b) => (a === b ? 0 : a - b)));
  });
});
