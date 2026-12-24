import { describe, expect, it } from "vitest";
import {
  busRoutes, directionStep, emptyCollection, otherWay, pointAtKm, ridePlan, startTrip, tripStep,
  type DirectionState, type Fix, type TripLeg,
} from "../src";

const T0 = 1_800_000_000_000;
const SPEED = 8; // m/s
const route = busRoutes["154"][0];
const MID = Math.floor(route.stops.length / 2);
const leg = ridePlan("154", route.stops[MID], route.stops.at(-1))!.legs[0];
const back = otherWay(leg)!.legs[0];

/** Off to the side by a repeatable amount, up to 20 m. */
const wobble = (i: number) => ((i * 37) % 41 - 20) / 111_200;
const fixAt = (on: TripLeg, km: number, i: number, speed: number | null, more: Partial<Fix> = {}): Fix => {
  const p = pointAtKm(on, km);
  return { lat: p.lat + wobble(i), lng: p.lng + wobble(i + 7), accuracy: 10, speed, at: T0 + i * 1000, ...more };
};

/** Judges leg while riding along another, a fix every 3 s. Gives the km ridden when warned, or null. */
function rideAlong(judged: TripLeg, on: TripLeg, km: number, fromKm = 0, boardedAt = T0): number | null {
  let s: DirectionState = {};
  for (let i = 0; fromKm + i * SPEED / 1000 <= Math.min(km, on.km); i += 3) {
    const at = fromKm + i * SPEED / 1000;
    const f = fixAt(on, at, i, SPEED);
    s = directionStep(s, judged, f, f.at, boardedAt);
    if (s.wrongWay) return at;
  }
  return null;
}

function wait(at: { lat: number; lng: number }, more: Partial<Fix> = {}, judged = leg) {
  let s: DirectionState = {};
  for (let i = 0; i < 6; i++) {
    const f: Fix = { ...at, accuracy: 10, speed: 0, at: T0 + i * 1000, ...more };
    s = directionStep(s, judged, f, f.at);
  }
  return s;
}

describe("otherWay", () => {
  it("is the same service from a nearby stop, heading elsewhere", () => {
    expect(back.service).toBe("154");
    expect(back.towards).not.toBe(leg.towards);
    expect(otherWay(back)!.legs[0].stops[0].code).toBe(leg.stops[0].code);
  });
  it("is nothing for a train or an unknown bus", () => {
    expect(otherWay({ ...leg, mode: "mrt" })).toBeNull();
    expect(otherWay({ ...leg, service: "nope" })).toBeNull();
  });
});

describe("waiting", () => {
  it("notices the stop across the road", () => expect(wait(back.stops[0]).wrongSide).toBe(true));
  it("is quiet at the right stop", () => expect(wait(leg.stops[0]).wrongSide).toBeUndefined());
  it("is quiet when the phone is unsure of its place", () =>
    expect(wait(back.stops[0], { accuracy: 45 }).wrongSide).toBeUndefined());
  it("clears once the rider has crossed", () => {
    const f: Fix = { ...leg.stops[0], accuracy: 10, speed: 1, at: T0 + 60_000 };
    expect(directionStep(wait(back.stops[0]), leg, f, f.at).wrongSide).toBeUndefined();
  });
  it("does not judge a rider who has never been near the stop", () => {
    let s: DirectionState = {};
    for (let i = 0; i < 60; i += 3) {
      const f = fixAt(back, 1 + i * SPEED / 1000, i, SPEED);
      s = directionStep(s, leg, f, f.at);
    }
    expect(s.wrongWay).toBeUndefined();
  });
});

describe("riding", () => {
  it("notices the bus going the other way within 600 m", () => {
    const km = rideAlong(leg, back, 3);
    expect(km).not.toBeNull();
    expect(km!).toBeLessThan(0.6);
  });
  it("notices it when the phone wakes up far along", () => expect(rideAlong(leg, back, 6, 4)).not.toBeNull());
  it("is quiet the right way", () => expect(rideAlong(leg, leg, 10)).toBeNull());
  it("does not take walking off that way for a bus", () => {
    let s: DirectionState = {};
    for (let i = 0; i < 600; i += 3) {
      const f = { ...fixAt(back, i * 1.4 / 1000, 0, 1.4), at: T0 + i * 1000 };
      s = directionStep(s, leg, f, f.at);
    }
    expect(s.wrongWay).toBeUndefined();
  });
  it("clears when the rider comes back", () => {
    const f: Fix = { ...leg.stops[0], accuracy: 10, speed: 1, at: T0 + 60_000 };
    expect(directionStep({ wrongWay: true }, leg, f, f.at, T0).wrongWay).toBeUndefined();
  });
});

it("never warns a rider going the right way, and nearly always one going the wrong way, on every service", () => {
  let wrong = 0, noticed = 0;
  const falseAlarms: string[] = [];
  for (const [service, routes] of Object.entries(busRoutes)) {
    for (const r of routes) {
      // From the middle, where there is a road to be on the wrong side of.
      const code = r.stops[Math.floor(r.stops.length / 3)];
      const judged = ridePlan(service, code, r.stops.at(-1))?.legs[0];
      const other = judged && otherWay(judged)?.legs[0];
      if (!judged || !other || other.km < 1.5) continue;
      if (rideAlong(judged, judged, 4) !== null) falseAlarms.push(`${service} ${code}`);
      // The phone was locked, and wakes further along: at 30 km/h, two minutes a km.
      for (const share of [0.3, 0.6, 0.9]) {
        const from = judged.km * share;
        if (rideAlong(judged, judged, from + 1.5, from, T0 - from * 120_000) !== null) falseAlarms.push(`${service} ${code} from ${share}`);
      }
      wrong++;
      if (rideAlong(judged, other, 1.5) !== null) noticed++;
    }
  }
  expect(falseAlarms).toEqual([]);
  expect(noticed / wrong).toBeGreaterThan(0.85);
}, 60_000);

describe("changeRide", () => {
  const plan = ridePlan("154", route.stops[MID], route.stops.at(-1))!;
  const boarded = () =>
    tripStep(startTrip(plan, leg.towards, T0, emptyCollection()), { type: "board", at: T0, evidence: "moving" }).trip!;

  it("follows the other bus from where the rider got on", () => {
    let t = tripStep(boarded(), { type: "changeRide", plan: otherWay(leg)! }).trip!;
    expect(t.to).toBe(back.towards);
    expect(t.legs[0]).toMatchObject({ status: "riding", startedAt: T0, reached: 0 });
    const f = { ...fixAt(back, 2, 0, SPEED), at: T0 + 8 * 60_000 };
    t = tripStep(t, { type: "fix", fix: f, now: f.at }).trip!;
    expect(t.legs[0].reached).toBeGreaterThan(2);
  });
  it("leaves a trip with a destination alone", () => {
    const planned = { ...plan, legs: [{ ...leg, ride: undefined }] };
    const t = startTrip(planned, "Home", T0, emptyCollection());
    expect(tripStep(t, { type: "changeRide", plan: otherWay(leg)! }).trip!.plan).toBe(planned);
  });
});
