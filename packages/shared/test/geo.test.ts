import { describe, expect, test } from "vitest";
import { distanceKm, formatKm } from "../src";

describe("geo", () => {
  test("Raffles Place to Changi Airport ≈ 18 km", () => {
    expect(distanceKm({ lat: 1.2840, lng: 103.8514 }, { lat: 1.3644, lng: 103.9915 })).toBeCloseTo(18.0, 0);
  });
  test("formatKm", () => {
    expect(formatKm(0.42)).toBe("420 m");
    expect(formatKm(3.21)).toBe("3.2 km");
  });
});
