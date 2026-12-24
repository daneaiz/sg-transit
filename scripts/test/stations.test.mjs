import { describe, expect, it } from "vitest";
import { keepKnown, toStations } from "../lib/stations.mjs";

const row = (BUILDING, LATITUDE, LONGITUDE) => ({ BUILDING, LATITUDE, LONGITUDE });

describe("toStations", () => {
  it("merges a station's lines and skips shops and unnamed sites", () => {
    const rows = [
      row("BUGIS MRT STATION (DT14)", "1.2", "103.8"),
      row("BUGIS MRT STATION (EW12)", "1.4", "103.9"),
      row("CAFE BUGIS MRT STATION", "1", "103"),
      row("MRT STATION (JS2)", "1", "103"),
      row("BAKAU LRT STATION (SE3)", "1.3", "103.9"),
    ];
    expect(toStations(rows, (n) => n.toLowerCase())).toEqual([
      { name: "bakau", lat: 1.3, lng: 103.9 },
      { name: "bugis", lat: 1.3, lng: 103.85 },
    ]);
  });
});

it("keepKnown keeps a station this search left out, and updates the rest", () => {
  const known = [{ name: "Bras Basah", lat: 1 }, { name: "Bugis", lat: 1 }];
  expect(keepKnown(known, [{ name: "Bugis", lat: 2 }, { name: "Aljunied", lat: 3 }])).toEqual([
    { name: "Aljunied", lat: 3 }, { name: "Bras Basah", lat: 1 }, { name: "Bugis", lat: 2 },
  ]);
});
