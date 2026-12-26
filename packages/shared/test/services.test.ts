import { describe, it, expect } from "vitest";
import { compareService, mergeServices, minutesUntil, etaLabel } from "../src/services";
import type { NextBus } from "../src/types";

const nb: NextBus = { eta: "2026-12-20T08:05:00+08:00", load: "SEA", wheelchair: true, type: "SD" };
const now = Date.parse("2026-12-20T08:00:00+08:00");

describe("services", () => {
  it("compareService", () => {
    expect(["961M", "10e", "NR1", "2", "10", "CT8", "961"].sort(compareService)).toEqual([
      "2", "10", "10e", "961", "961M", "CT8", "NR1",
    ]);
  });
  it("mergeServices", () => {
    expect(
      mergeServices(
        [{ service: "10", operator: "SBST", next: [nb] }, { service: "999", operator: "SMRT", next: [nb] }],
        ["13", "10"],
      ).map((r) => [r.service, r.operating]),
    ).toEqual([["10", true], ["999", true], ["13", false]]);
  });
  it("mergeServices with no schedule and live-with-empty-next", () => {
    const rows = mergeServices([{ service: "5", operator: "X", next: [] }], undefined);
    expect(rows).toEqual([{ service: "5", operator: "", next: [], operating: false }]);
    expect(mergeServices([], ["7"])[0]).toEqual({ service: "7", operator: "", next: [], operating: false });
  });
  it("minutesUntil / etaLabel", () => {
    expect(etaLabel("2026-12-20T08:00:40+08:00", now)).toBe("Arr");
    expect(etaLabel("2026-12-20T08:04:10+08:00", now)).toBe("5 min");
    expect(minutesUntil("2026-12-20T08:04:10+08:00", now)).toBe(5);
    expect(minutesUntil("2026-12-20T07:59:30+08:00", now)).toBeNull();
  });
  it("etaLabel says Arr from before a bus is due until it has had time to leave", () => {
    expect(etaLabel("2026-12-20T08:01:31+08:00", now)).toBe("2 min");
    expect(etaLabel("2026-12-20T08:01:30+08:00", now)).toBe("Arr");
    expect(etaLabel("2026-12-20T07:58:30+08:00", now)).toBe("Arr");
    expect(etaLabel("2026-12-20T07:58:29+08:00", now)).toBeNull();
  });
  it("returns null for unparseable times", () => {
    expect(minutesUntil("", now)).toBeNull();
    expect(minutesUntil("garbage", now)).toBeNull();
    expect(etaLabel("", now)).toBeNull();
    expect(etaLabel("garbage", now)).toBeNull();
  });
});
