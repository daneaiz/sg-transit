import { describe, expect, it } from "vitest";
import { keepKnown, toExits, toStations } from "../lib/stations.mjs";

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
      { name: "bakau", lat: 1.3, lng: 103.9, codes: ["SE3"] },
      { name: "bugis", lat: 1.3, lng: 103.85, codes: ["DT14", "EW12"] },
    ]);
  });
  it("leaves out the numbers of lines being built", () => {
    const rows = [row("CHOA CHU KANG MRT STATION (NS4 / BP1 / JS1)", "1.3", "103.8")];
    expect(toStations(rows, (n) => n)[0].codes).toEqual(["BP1", "NS4"]);
  });
});

describe("toExits", () => {
  const exit = (STATION_NA, EXIT_CODE, lng, lat) => ({ properties: { STATION_NA, EXIT_CODE }, geometry: { coordinates: [lng, lat] } });
  const stations = [
    { name: "Paya Lebar", lat: 1.318, lng: 103.892, codes: ["CC9", "EW8"] },
    { name: "Hume", lat: 1.35, lng: 103.77, codes: ["DT4"] },
  ];
  it("finds a station by its name or its number, with exits in order", () => {
    const list = [
      exit("PAYA LEBAR MRT STATION", "Exit B", 103.892, 1.318), exit("PAYA LEBAR MRT STATION", "Exit A", 103.893, 1.318),
      exit("CC9", "E", 103.8925, 1.318), exit("EW8 / CC9", "F", 103.8925, 1.318), exit("DT4", "10", 103.77, 1.35), exit("DT4", "2", 103.77, 1.35),
    ];
    const exits = toExits(list, stations);
    expect(exits["Paya Lebar"].map((e) => e.code)).toEqual(["A", "B", "E", "F"]);
    expect(exits.Hume.map((e) => e.code)).toEqual(["2", "10"]);
  });
  it("keeps the closer of an exit listed twice, and skips stations not on the list", () => {
    const list = [
      exit("PAYA LEBAR MRT STATION", "Exit A", 103.899, 1.318), exit("PAYA LEBAR MRT STATION", "Exit A", 103.893, 1.318),
      exit("TE30", "1", 103.9, 1.3),
    ];
    expect(toExits(list, stations)).toEqual({ "Paya Lebar": [{ code: "A", lat: 1.318, lng: 103.893 }] });
  });
});

it("keepKnown keeps a station this search left out, and updates the rest", () => {
  const known = [{ name: "Bras Basah", lat: 1 }, { name: "Bugis", lat: 1 }];
  expect(keepKnown(known, [{ name: "Bugis", lat: 2 }, { name: "Aljunied", lat: 3 }])).toEqual([
    { name: "Aljunied", lat: 3 }, { name: "Bras Basah", lat: 1 }, { name: "Bugis", lat: 2 },
  ]);
});
