import { describe, expect, it } from "vitest";
import {
  bearingAt, boardingStep, canAdvance, distanceKm, indexAtKm, isGoodFix, lineUntil, nearEnd, pointAtKm, snapKm, timeIndex,
  type BoardingState, type Fix, type TripLeg,
} from "../src";

// Kilometres north and east of a point in Singapore.
const KM = 6371 * Math.PI / 180;
const at = (north: number, east: number) =>
  ({ lat: 1.35 + north / KM, lng: 103.8 + east / (KM * Math.cos(1.35 * Math.PI / 180)) });
const pt = (north: number, east: number): [number, number] => [at(north, east).lat, at(north, east).lng];

/** A leg whose stops sit at the given km of a line running as described. */
const leg = (mode: TripLeg["mode"], line: [number, number][], stopKm: number[], km = stopKm[stopKm.length - 1]): TripLeg => {
  const l: TripLeg = { mode, service: "10", towards: "End", minutes: 20, km, line, stops: [] };
  l.stops = stopKm.map((k, i) => ({ code: String(10000 + i), name: `S${i}`, km: k, ...pointAtKm(l, k) }));
  return l;
};
const east = leg("bus", [pt(0, 0), pt(0, 9)], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
const train = leg("mrt", [pt(0, 0), pt(0, 9)], [0, 3, 9]);
// East along the road, round a 1 km-wide block, and east past km 1's point again at km 4.
const loop = leg("bus", [pt(0, 0), pt(0, 1.5), pt(0.5, 1.5), pt(0.5, 0.5), pt(0, 0.5), pt(0, 2)], [0, 5]);

describe("isGoodFix", () => {
  const f: Fix = { lat: 1.35, lng: 103.8, accuracy: 50, speed: 0, at: 100_000 };
  it("needs accuracy of 50 m or better and an age under 30 s", () => {
    expect(isGoodFix(f, 129_999)).toBe(true);
    expect(isGoodFix(f, 130_000)).toBe(false);
    expect(isGoodFix({ ...f, accuracy: 51 }, 100_000)).toBe(false);
  });
});

describe("lineUntil", () => {
  it("keeps the bends passed and ends at km", () => {
    const line = lineUntil(loop, 1.7);
    expect(line).toHaveLength(3);
    expect(line[2]).toEqual(pointAtKm(loop, 1.7));
  });
  it("is empty at the start", () => expect(lineUntil(east, 0)).toEqual([]));
});

describe("snapKm", () => {
  it("projects onto the line", () => {
    expect(snapKm(east, at(0.03, 1.4), 0)).toBeCloseTo(1.4, 2);
  });
  it("is scaled so the whole line measures leg.km", () => {
    const stretched = leg("bus", [pt(0, 0), pt(0, 2)], [0, 3]);
    expect(snapKm(stretched, at(0, 1), 0)).toBeCloseTo(1.5, 2);
  });
  it("takes the pass of a loop that lies ahead of the rider", () => {
    expect(snapKm(loop, at(0, 1), 0.5)).toBeCloseTo(1, 2);
    expect(snapKm(loop, at(0, 1), 3.5)).toBeCloseTo(4, 2);
  });
  it.each([1, 0.15])("keeps to the earlier pass when noise favours the way back (%s km out)", (length) => {
    // Out east and back along the other side of the road, 10 m north.
    const road = leg("bus", [pt(0, 0), pt(0, length), pt(0.01, length), pt(0.01, 0)], [0, 2 * length + 0.01]);
    const rider = length / 2;
    expect(snapKm(road, at(0.008, rider), rider - 0.05)).toBeCloseTo(rider, 2);
  });
  it.each([1, 0.15])("keeps to the earlier pass when the fix is well off the road (%s km out)", (length) => {
    // 75 m from the way out, 65 m from the way back.
    const road = leg("bus", [pt(0, 0), pt(0, length), pt(0.01, length), pt(0.01, 0)], [0, 2 * length + 0.01]);
    const rider = length / 2;
    expect(snapKm(road, at(0.075, rider), rider - 0.05)).toBeCloseTo(rider, 2);
  });
  it("stays within 0.2 km behind and 3 km ahead", () => {
    expect(snapKm(east, at(0, 1), 4)).toBeCloseTo(3.8, 2);
    expect(snapKm(east, at(0, 8), 1)).toBeCloseTo(4, 2);
  });
});

describe("indexAtKm", () => {
  it("is the last stop at or just ahead of km", () => {
    expect(indexAtKm(east, 0)).toBe(0);
    expect(indexAtKm(east, 1.96)).toBe(1);
    expect(indexAtKm(east, 1.971)).toBe(2);
    expect(indexAtKm(east, 20)).toBe(9);
  });
});

describe("timeIndex", () => {
  it("places the rider by time elapsed", () => {
    expect([4, 5]).toContain(timeIndex(east, { km: 0, at: 0 }, 10 * 60_000));
    expect(timeIndex(east, { km: 0, at: 5_000 }, 5_000)).toBe(0);
  });
  it("never reaches the alighting stop", () => {
    expect(timeIndex(east, { km: 0, at: 0 }, 60 * 60_000)).toBe(east.stops.length - 2);
  });
});

describe("canAdvance", () => {
  it("allows at most 2 stops ahead of the time estimate, up to the last stop", () => {
    expect(canAdvance(4, 3, 9)).toBe(true);
    expect(canAdvance(5, 3, 9)).toBe(false);
    expect(canAdvance(8, 8, 9)).toBe(true);
    expect(canAdvance(9, 8, 9)).toBe(false);
  });
});

describe("nearEnd", () => {
  const fix = (p: { lat: number; lng: number }): Fix => ({ ...p, accuracy: 10, speed: 0, at: 0 });
  it("is within 100 m of the last stop", () => {
    expect(nearEnd(east, fix(at(0, 8.91)))).toBe(true);
    expect(nearEnd(east, fix(at(0, 8.89)))).toBe(false);
  });
});

describe("pointAtKm and bearingAt", () => {
  const north = leg("bus", [pt(0, 0), pt(2, 0)], [0, 2]);
  const bend = leg("bus", [pt(0, 0), pt(0, 1), pt(1, 1), pt(1, 1)], [0, 2]);
  it("finds points along the line", () => {
    expect(pointAtKm(east, 0)).toEqual({ lat: east.line[0][0], lng: east.line[0][1] });
    expect(distanceKm(pointAtKm(bend, 1.5), at(0.5, 1))).toBeLessThan(0.005);
    expect(distanceKm(pointAtKm(east, 99), at(0, 9))).toBeLessThan(0.005);
  });
  it("gives the direction of the line", () => {
    expect(Math.abs(bearingAt(east, 4) - 90)).toBeLessThan(1);
    expect(bearingAt(north, 1)).toBeCloseTo(0, 5);
    expect(Math.abs(bearingAt(bend, 0.5) - 90)).toBeLessThan(1);
    expect(bearingAt(bend, 2)).toBeCloseTo(0, 5);
  });
});

describe("legs too short to measure", () => {
  const stop = { code: "1", name: "A", km: 0, ...at(0, 0) };
  const flat: TripLeg = { mode: "walk", service: "", towards: "A", minutes: 1, km: 0, line: [pt(0, 0), pt(0, 0.1)], stops: [stop, stop] };
  const dot: TripLeg = { ...flat, km: 0.1, line: [pt(0, 0)] };
  const none: TripLeg = { ...flat, km: 0.1, line: [] };
  it.each([["no length", flat], ["one point", dot], ["no line", none]])("has a finite point and bearing with %s", (_, l) => {
    for (const p of [pointAtKm(l, 0), pointAtKm(l, 0.05)]) {
      expect(Number.isFinite(p.lat) && Number.isFinite(p.lng)).toBe(true);
    }
    expect(Number.isFinite(bearingAt(l, 0))).toBe(true);
    expect(Number.isFinite(snapKm(l, at(0, 0), 0))).toBe(true);
  });
});

describe("boardingStep", () => {
  const fix = (s: number, metres: number, over: Partial<Fix> = {}): Fix =>
    ({ ...at(0, metres / 1000), accuracy: 10, speed: 4, at: s * 1000, ...over });
  const run = (l: TripLeg, fixes: Fix[], s: BoardingState = {}) =>
    fixes.reduce((state, f) => boardingStep(state, l, f, f.at), s);
  const ride = (from: number, seconds = 10) =>
    Array.from({ length: seconds + 1 }, (_, i) => fix(i, from + 4 * i));

  it("unlocks after 10 s of speed from near the boarding stop", () => {
    expect(run(east, ride(80)).evidence).toEqual({ kind: "moving", at: 0 });
  });
  it("needs the full 10 s", () => {
    expect(run(east, ride(80, 9)).evidence).toBeUndefined();
  });
  it("needs movement off the line to start within 100 m for a bus and 200 m for the MRT", () => {
    // 60 m north of the line: too far from it to count as riding along it.
    const beside = (from: number) => ride(from).map((f) => ({ ...f, lat: at(0.06, 0).lat }));
    expect(run(east, beside(120)).evidence).toBeUndefined();
    expect(run(train, beside(150)).evidence).toEqual({ kind: "moving", at: 0 });
    expect(run(train, beside(250)).evidence).toBeUndefined();
  });
  it("unlocks a run that started past the stop when every fix of it is on the line (phone locked at the stop)", () => {
    expect(run(east, ride(300)).evidence).toEqual({ kind: "moving", at: 0 });
    expect(run(train, ride(2500)).evidence).toEqual({ kind: "moving", at: 0 });
  });
  it("does not unlock a run started away from the stop with a fix off the line", () => {
    const fixes = ride(300);
    fixes[5] = { ...fixes[5], lat: at(0.08, 0).lat };
    expect(run(east, fixes).evidence).toBeUndefined();
  });
  it("does not unlock a run behind the boarding stop", () => {
    const behind = Array.from({ length: 11 }, (_, i) => fix(i, -400 + 4 * i));
    expect(run(east, behind).evidence).toBeUndefined();
  });
  describe("a fast run off the route", () => {
    const far = (seconds: number) =>
      Array.from({ length: seconds + 1 }, (_, i) => ({ ...fix(i, 4 * i), lat: at(1, 0).lat }));
    it("never counts as evidence", () => {
      expect(run(east, far(60)).evidence).toBeUndefined();
    });
    it("lets the rider board without evidence after 30 s, and keeps that", () => {
      expect(run(east, far(29)).movingUnprovenAt).toBeUndefined();
      const s = run(east, far(30));
      expect(s.movingUnprovenAt).toBe(30_000);
      expect(run(east, [fix(31, 200, { speed: 0, lat: at(1, 0).lat })], s).movingUnprovenAt).toBe(30_000);
    });
    it("needs the 30 s without a gap", () => {
      const fixes = far(30).filter((f) => f.at <= 5000 || f.at >= 35_000);
      expect(run(east, fixes).movingUnprovenAt).toBeUndefined();
    });
  });
  it("needs more than 10 km/h", () => {
    const walking = ride(0).map((f) => ({ ...f, speed: 10 / 3.6 }));
    expect(run(east, walking).evidence).toBeUndefined();
  });
  it("starts again after slowing down", () => {
    const s = run(east, [fix(0, 0), fix(5, 20), fix(6, 24, { speed: 0 }), fix(7, 28), fix(12, 48)]);
    expect(s.evidence).toBeUndefined();
    expect(run(east, [fix(17, 68)], s).evidence).toEqual({ kind: "moving", at: 7000 });
  });
  it("does not count time across a gap with no good fix", () => {
    expect(run(east, [fix(0, 0), fix(60, 40)]).evidence).toBeUndefined();
  });
  it("ignores inaccurate fixes", () => {
    const bad = { accuracy: 80 };
    expect(run(east, [fix(0, 0, bad), fix(10, 40, bad)]).evidence).toBeUndefined();
    expect(run(east, [fix(0, 0), fix(5, 20, { ...bad, speed: 0 }), fix(10, 40)]).evidence)
      .toEqual({ kind: "moving", at: 0 });
  });
  it.each([null, -1])("works speed out from positions when the fix says %s", (speed) => {
    const fixes = ride(0, 11).map((f) => ({ ...f, speed }));
    expect(run(east, fixes).evidence).toEqual({ kind: "moving", at: 1000 });
    expect(run(east, fixes.map((f) => ({ ...f, ...at(0, 0) }))).evidence).toBeUndefined();
  });
  it("is not confused by the same fix arriving twice", () => {
    const f = fix(1, 4, { speed: null });
    expect(run(east, [fix(0, 0, { speed: null }), f, f, fix(11, 44, { speed: null })]).evidence)
      .toEqual({ kind: "moving", at: 1000 });
  });
  it("keeps evidence once set", () => {
    const s = run(east, ride(80));
    expect(run(east, [fix(20, 500, { speed: 0 })], s).evidence).toEqual({ kind: "moving", at: 0 });
  });

  const lost = (l: TripLeg, s: BoardingState, seconds: number) => boardingStep(s, l, null, seconds * 1000);
  const waiting = (l: TripLeg) => run(l, [fix(100, 150, { speed: 0 })]);

  it("unlocks an MRT leg once location has been lost for 60 s at the station", () => {
    expect(lost(train, waiting(train), 159).evidence).toBeUndefined();
    expect(lost(train, waiting(train), 160).evidence).toEqual({ kind: "underground", at: 100_000 });
  });
  it("treats stale and inaccurate fixes as lost location", () => {
    const s = waiting(train);
    for (const f of [fix(100, 150, { speed: 0 }), fix(160, 150, { accuracy: 500 })]) {
      expect(boardingStep(s, train, f, 160_000).evidence).toEqual({ kind: "underground", at: 100_000 });
    }
  });
  it("allows the last good fix up to 5 min after being at the station", () => {
    const later = (seconds: number) => run(train, [fix(seconds, 400, { speed: 0 })], waiting(train));
    expect(lost(train, later(400), 460).evidence).toEqual({ kind: "underground", at: 400_000 });
    expect(lost(train, later(401), 461).evidence).toBeUndefined();
  });
  it("knows a rider is in the station after 10 s of rough fixes there, with no good fix ever", () => {
    const rough = (seconds: number, m = 400, accuracy = 300) => fix(seconds, m, { accuracy, speed: null });
    expect(run(train, [rough(0), rough(9)]).inStation).toBeUndefined();
    const s = run(train, [rough(0), rough(5), rough(10)]);
    expect(s.inStation).toBe(true);
    expect(s.evidence).toBeUndefined();
    // Kept when a good fix comes, as at the next station.
    expect(run(train, [fix(40, 900, { speed: 0 })], s).inStation).toBe(true);
  });
  it("does not take rough fixes as being in the station when far off, too rough, broken up or for a bus", () => {
    const rough = (seconds: number, m: number, accuracy: number) => fix(seconds, m, { accuracy, speed: null });
    expect(run(train, [rough(0, 900, 300), rough(60, 900, 300)]).inStation).toBeUndefined();
    expect(run(train, [rough(0, 0, 1500), rough(60, 0, 1500)]).inStation).toBeUndefined();
    expect(run(east, [rough(0, 0, 300), rough(60, 0, 300)]).inStation).toBeUndefined();
    expect(run(train, [rough(0, 400, 300), fix(5, -400, { speed: 0 }), rough(12, 400, 300)]).inStation).toBeUndefined();
  });
  it("knows a rider is at the station, or on the line past it, from one good fix, standing still", () => {
    expect(run(train, [fix(0, 150, { speed: 0 })])).toMatchObject({ inStation: true });
    expect(run(train, [fix(0, 3000, { speed: 0 })])).toMatchObject({ inStation: true });
    expect(run(train, [fix(0, 150, { speed: 0 })]).evidence).toBeUndefined();
    expect(run(train, [fix(0, -400, { speed: 0 })]).inStation).toBeUndefined();
    expect(run(east, [fix(0, 0, { speed: 0 })]).inStation).toBeUndefined();
  });
  it("never unlocks underground away from the station or on a bus leg", () => {
    expect(lost(train, run(train, [fix(0, 250, { speed: 0 })]), 600).evidence).toBeUndefined();
    expect(lost(train, {}, 600).evidence).toBeUndefined();
    expect(lost(east, run(east, [fix(100, 0, { speed: 0 })]), 600).evidence).toBeUndefined();
  });
});
