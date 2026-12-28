import { describe, expect, it } from "vitest";
import { decodeLine, distanceKm, roadBetween, stops } from "../src";

describe("roadBetween", () => {
  it("runs from beside one stop to beside the next", () => {
    const at = (code: string) => stops.find((s) => s.code === code)!;
    const road = roadBetween("70379", "70201")!;
    expect(road.length).toBeGreaterThan(2);
    expect(distanceKm(road[0], at("70379"))).toBeLessThan(0.06);
    expect(distanceKm(road.at(-1)!, at("70201"))).toBeLessThan(0.06);
  });
  it("is null for stops no bus goes between", () => {
    expect(roadBetween("70379", "nope")).toBeNull();
    expect(roadBetween("to", "String")).toBeNull();
  });
});

describe("decodeLine", () => {
  it("reads an encoded polyline", () => {
    expect(decodeLine("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([{ lat: 38.5, lng: -120.2 }, { lat: 40.7, lng: -120.95 }, { lat: 43.252, lng: -126.453 }]);
  });
});
