import { describe, expect, it } from "vitest";
import {
  emptyCollection, pointAtKm, startTrip, tripStep,
  type ActiveTrip, type Collection, type Fix, type TripEffect, type TripEvent, type TripLeg, type TripPlan,
} from "../src";

// Kilometres north and east of a point in Singapore.
const KM = 6371 * Math.PI / 180;
const at = (north: number, east: number) =>
  ({ lat: 1.35 + north / KM, lng: 103.8 + east / (KM * Math.cos(1.35 * Math.PI / 180)) });
const pt = (north: number, east: number): [number, number] => [at(north, east).lat, at(north, east).lng];

const MIN = 60_000;
const T0 = 1_800_000_000_000;

/** A leg along a straight line, its stops at the given km. Stop i is coded `${prefix}${i}` and named the same. */
const leg = (mode: TripLeg["mode"], service: string, from: [number, number], to: [number, number],
  stopKm: number[], minutes: number, prefix: string): TripLeg => {
  const l: TripLeg = { mode, service, towards: "", minutes, km: stopKm[stopKm.length - 1], line: [from, to], stops: [] };
  l.stops = stopKm.map((k, i) => ({ code: `${prefix}${i}`, name: `${prefix}${i}`, km: k, ...pointAtKm(l, k) }));
  l.towards = l.stops[l.stops.length - 1].name;
  return l;
};

// East 4 km by bus, a short walk north, then 9 km east by train, then a walk north.
const bus = leg("bus", "155", pt(0, 0), pt(0, 4), [0, 0.5, 1, 2, 4], 20, "B");
const walk = leg("walk", "", pt(0, 4), pt(0.3, 4), [0, 0.3], 5, "W");
const train = leg("mrt", "EW", pt(0.3, 4), pt(0.3, 13), [0, 3, 9], 20, "M");
const walkEnd = leg("walk", "", pt(0.3, 13), pt(0.6, 13), [0, 0.3], 4, "E");
const plan = (...legs: TripLeg[]): TripPlan => ({ minutes: 60, walkMinutes: 5, changes: legs.length - 1, legs });

const fix = (p: { lat: number; lng: number }, time: number, accuracy = 10): Fix =>
  ({ ...p, accuracy, speed: 8, at: time });
/** A good fix on a leg at km. */
const fixOn = (l: TripLeg, km: number, time: number) => fix(pointAtKm(l, km), time);

/** Feeds events in order, collecting every effect. */
function run(t: ActiveTrip | null, ...events: TripEvent[]) {
  const effects: TripEffect[] = [];
  for (const e of events) {
    if (!t) throw new Error("trip already closed");
    const r = tripStep(t, e);
    t = r.trip;
    effects.push(...r.effects);
  }
  return { trip: t, effects };
}
const toasts = (fx: TripEffect[]) => fx.flatMap((f) => (f.type === "toast" ? [f.text] : []));
const legFx = (fx: TripEffect[]) => fx.flatMap((f) => (f.type === "leg" ? [f.award] : []));
const closeFx = (fx: TripEffect[]) => fx.flatMap((f) => (f.type === "close" ? [f] : []));

const board = (time: number, evidence: "moving" | "underground" | "none" = "moving"): TripEvent =>
  ({ type: "board", at: time, evidence });

describe("startTrip", () => {
  it("starts with the first vehicle leg waiting", () => {
    const t = startTrip(plan(bus, walk, train), "Paya Lebar", T0, emptyCollection());
    expect(t).toMatchObject({ version: 1, to: "Paya Lebar", startedAt: T0, leg: 0, noPoints: false, vehicleLegsBoarded: 0 });
    expect(t.legs.map((l) => l.status)).toEqual(["waiting", "waiting", "waiting"]);
    expect(t.legs[0]).toMatchObject({ reached: 0, km: 0, confirmed: false });
  });
  it("starts a leading walk at once", () => {
    const t = startTrip(plan(walk, train), "X", T0, emptyCollection());
    expect(t.legs[0]).toMatchObject({ status: "riding", startedAt: T0 });
    expect(t.legs[1].status).toBe("waiting");
  });
  it("copies the collection's seen stops and rides", () => {
    const c: Collection = { ...emptyCollection(), seen: ["bus:B1"], rode: ["bus:155"] };
    const t = startTrip(plan(bus), "X", T0, c);
    expect(t.seen).toEqual(["bus:B1"]);
    expect(t.rode).toEqual(["bus:155"]);
    t.seen.push("bus:B2");
    expect(c.seen).toEqual(["bus:B1"]);
  });
});

describe("boarding", () => {
  it("moves a waiting leg to riding from when the movement began", () => {
    const { trip, effects } = run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), board(T0 + MIN));
    expect(trip!.legs[0]).toMatchObject({ status: "riding", startedAt: T0 + MIN, evidence: "moving" });
    expect(trip!.vehicleLegsBoarded).toBe(1);
    expect(effects).toEqual([]);
  });
  it("toasts a smooth change on boarding a second vehicle", () => {
    const { trip, effects } = run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()),
      board(T0), { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN },
      { type: "tick", now: T0 + 15 * MIN }, board(T0 + 16 * MIN, "underground"));
    expect(trip!.legs[2]).toMatchObject({ status: "riding", evidence: "underground" });
    expect(toasts(effects)).toContain("Smooth change! 🎉 +20 XP");
    expect(toasts(effects).filter((t) => t === "Smooth change! 🎉 +20 XP")).toHaveLength(1);
  });
  it("ignores a board while no vehicle leg is waiting", () => {
    const t = startTrip(plan(walk, train), "X", T0, emptyCollection());
    const r = tripStep(t, board(T0));
    expect(r.trip!.legs[0].status).toBe("riding");
    expect(r.trip!.legs[1].status).toBe("waiting");
    expect(r.trip!.vehicleLegsBoarded).toBe(0);
  });
});

describe("riding on location", () => {
  const boarded = () => run(startTrip(plan(bus, walk, train), "Paya Lebar", T0, emptyCollection()), board(T0)).trip!;

  it("ends the leg near the alighting stop, awards it and starts the walk", () => {
    const now = T0 + 12 * MIN;
    const { trip, effects } = run(boarded(), { type: "fix", fix: fixOn(bus, 3.95, now), now });
    expect(trip!.legs[0]).toMatchObject({ status: "done", reached: 4, confirmed: true });
    const [award] = legFx(effects);
    expect(award).toMatchObject({ km: 4, distancePoints: 20, newStops: ["bus:B1", "bus:B2", "bus:B3", "bus:B4"],
      firstRide: true, change: false, points: 20 + 12 + 30, rideKey: "bus:155" });
    expect(trip!.leg).toBe(1);
    expect(trip!.legs[1]).toMatchObject({ status: "riding", startedAt: now });
    expect(trip!.seen).toEqual(expect.arrayContaining(["bus:B0", "bus:B4"]));
    expect(trip!.rode).toEqual(["bus:155"]);
  });

  it("ignores fixes that are not good", () => {
    const now = T0 + 12 * MIN;
    const { trip } = run(boarded(), { type: "fix", fix: fix(pointAtKm(bus, 4), now, 80), now },
      { type: "fix", fix: fixOn(bus, 4, now - 30_000), now });
    expect(trip!.legs[0]).toMatchObject({ status: "riding", reached: 0, km: 0 });
  });

  it("tracks the snapped km and never moves reached backwards", () => {
    const { trip } = run(boarded(),
      { type: "fix", fix: fixOn(bus, 2.1, T0 + 5 * MIN), now: T0 + 5 * MIN },
      { type: "fix", fix: fixOn(bus, 1.95, T0 + 6 * MIN), now: T0 + 6 * MIN });
    expect(trip!.legs[0].reached).toBe(3);
    expect(trip!.legs[0].km).toBeCloseTo(1.95, 2);
  });

  it("toasts each new stop passed, once, and not stops already collected", () => {
    const c: Collection = { ...emptyCollection(), seen: ["bus:B2"] };
    const now = T0 + 5 * MIN;
    const { effects } = run(run(startTrip(plan(bus), "X", T0, c), board(T0)).trip,
      { type: "fix", fix: fixOn(bus, 2.05, now), now }, { type: "fix", fix: fixOn(bus, 2.1, now + 1000), now: now + 1000 });
    expect(toasts(effects)).toEqual(["New stop! 🎉 +3 XP", "New stop! 🎉 +3 XP"]); // B1 and B3; B2 was seen
  });

  it("calls MRT stops stations", () => {
    const now = T0 + 5 * MIN;
    const { effects } = run(startTrip(plan(train), "X", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(train, 3, now), now });
    expect(toasts(effects)).toEqual(["New station! 🎉 +3 XP"]);
  });

  it("does not end a loop leg at its start, where it passes near its alighting stop", () => {
    // 2 km east, 60 m north, and back west to 60 m from where it began.
    const out: TripLeg = { mode: "bus", service: "10", towards: "", minutes: 20, km: 4.06,
      line: [pt(0, 0), pt(0, 2), pt(0.06, 2), pt(0.06, 0)], stops: [] };
    out.stops = [0, 2, 4.06].map((k, i) => ({ code: `O${i}`, name: `O${i}`, km: k, ...pointAtKm(out, k) }));
    const boarded = run(startTrip(plan(out), "X", T0, emptyCollection()), board(T0)).trip!;
    const early = run(boarded, { type: "fix", fix: fixOn(out, 0.05, T0 + MIN), now: T0 + MIN });
    expect(early.trip!.legs[0]).toMatchObject({ status: "riding", confirmed: false });
    const end = run(early.trip, { type: "fix", fix: fixOn(out, 2.5, T0 + 10 * MIN), now: T0 + 10 * MIN },
      { type: "fix", fix: fixOn(out, 4.0, T0 + 19 * MIN), now: T0 + 19 * MIN });
    expect(end.trip).toBeNull();
    expect(legFx(end.effects)[0].km).toBeCloseTo(4.06);
  });

  describe("a fix off the line near the alighting stop", () => {
    /** Out east 2 km, across `gap` km north (the other carriageway), back west to above the start. 20 min. */
    const loopLeg = (gap: number, stopKm: number[]) => {
      const l: TripLeg = { mode: "bus", service: "10", towards: "", minutes: 20, km: 4 + gap,
        line: [pt(0, 0), pt(0, 2), pt(gap, 2), pt(gap, 0)], stops: [] };
      l.stops = [...stopKm, l.km].map((k, i) => ({ code: `Q${i}`, name: `Q${i}`, km: k, ...pointAtKm(l, k) }));
      return l;
    };
    const ride = (l: TripLeg, ...events: TripEvent[]) =>
      run(startTrip(plan(l), "X", T0, emptyCollection()), board(T0), ...events);
    const fixAt = (north: number, east: number, time: number, accuracy = 40): TripEvent =>
      ({ type: "fix", fix: fix(at(north, east), time, accuracy), now: time });

    it("does not end the leg early in it (reviewer's repro)", () => {
      const l = loopLeg(0.04, [0, 2]);
      const { trip } = ride(l, fixAt(0, 0.05, T0 + MIN), fixAt(0.095, 0.05, T0 + MIN + 1000));
      expect(trip!.legs[0]).toMatchObject({ status: "riding", confirmed: false });
    });

    it("does not end the leg from an early pass outside the snap window after a phone lock", () => {
      // The other carriageway is 80 m away, and the time estimate moved the window on to km 0.5.
      const l = loopLeg(0.08, [0, 0.5, 1, 2]);
      const { trip } = ride(l, { type: "tick", now: T0 + 3 * MIN }, fixAt(0, 0.05, T0 + 3 * MIN + 1000, 10));
      expect(trip!.legs[0].reached).toBe(1);
      expect(trip!.legs[0]).toMatchObject({ status: "riding", confirmed: false });
    });

    it("still confirms late in the leg", () => {
      const l = loopLeg(0.04, [0, 2]);
      const { trip, effects } = ride(l, fixAt(0.095, 0.05, T0 + 15 * MIN));
      expect(trip).toBeNull();
      expect(closeFx(effects)[0].entry.finished).toBe(true);
    });
  });

  it("snaps from the stop the time estimate reached, not an older fix", () => {
    const now = T0 + 10 * MIN;
    const { trip } = run(boarded(), { type: "tick", now }, { type: "fix", fix: fixOn(bus, 3.5, now + 1000), now: now + 1000 });
    expect(trip!.legs[0].km).toBeCloseTo(3.5, 2);
  });

  it("counts a stop code that a loop passes twice once", () => {
    const loop = leg("bus", "155", pt(0, 0), pt(0, 4), [0, 1, 2, 3, 4], 20, "L");
    loop.stops[3] = { ...loop.stops[3], code: "L1" };
    const { effects } = run(startTrip(plan(loop), "X", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(loop, 3.97, T0 + 15 * MIN), now: T0 + 15 * MIN });
    expect(toasts(effects)).toHaveLength(3); // L1, L2, L4
    expect(legFx(effects)[0].newStops).toEqual(["bus:L1", "bus:L2", "bus:L4"]);
  });
});

describe("walk legs", () => {
  const onWalk = () => run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), board(T0),
    { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN }).trip!;

  it("finish after their minutes on a tick", () => {
    const early = run(onWalk(), { type: "tick", now: T0 + 14 * MIN });
    expect(early.trip!.legs[1].status).toBe("riding");
    const { trip, effects } = run(onWalk(), { type: "tick", now: T0 + 15 * MIN });
    expect(trip!.legs[1].status).toBe("done");
    expect(trip!.leg).toBe(2);
    expect(trip!.legs[2].status).toBe("waiting");
    expect(effects).toEqual([]);
  });

  it("wait for a slow walker while there is location, and go on from where it was lost", () => {
    const long = leg("walk", "", pt(0, 0), pt(1, 0), [0, 1], 10, "W");
    const seen = (km: number, min: number) => ({ type: "fix" as const, fix: fixOn(long, km, T0 + min * MIN), now: T0 + min * MIN });
    const slow = run(startTrip(plan(long, bus), "X", T0, emptyCollection()), seen(0.2, 5), seen(0.5, 12), { type: "tick", now: T0 + 12 * MIN }).trip!;
    expect(slow.legs[0]).toMatchObject({ status: "riding" });
    expect(slow.legs[0].km).toBeCloseTo(0.5);
    // Wandering a few metres does not count as moving.
    expect(run(slow, seen(0.51, 12.1)).trip!.legs[0].km).toBeCloseTo(0.5, 6);
    // Half of it is left, so 5 minutes.
    expect(run(slow, { type: "tick", now: T0 + 16.9 * MIN }).trip!.legs[0].status).toBe("riding");
    expect(run(slow, { type: "tick", now: T0 + 17 * MIN }).trip!.legs[0].status).toBe("done");
  });

  it("finish on a good fix near their end", () => {
    const now = T0 + 11 * MIN;
    const { trip } = run(onWalk(), { type: "fix", fix: fixOn(walk, 0.28, now), now });
    expect(trip!.legs[1].status).toBe("done");
    expect(trip!.legs[2].status).toBe("waiting");
  });
  it("finish when the next vehicle's boarding gate finds evidence (endWalk)", () => {
    const now = T0 + 11 * MIN;
    const { trip, effects } = run(onWalk(), { type: "endWalk", now });
    expect(trip!.legs[1]).toMatchObject({ status: "done", reached: 1 });
    expect(trip!.leg).toBe(2);
    expect(trip!.legs[2].status).toBe("waiting");
    expect(effects).toEqual([]);
    // Then boarding works as usual, with the evidence the gate found during the walk.
    expect(run(trip, board(T0 + 10.5 * MIN, "underground")).trip!.legs[2])
      .toMatchObject({ status: "riding", startedAt: T0 + 10.5 * MIN, evidence: "underground" });
  });

  it("finish when the rider says so, on to the next vehicle or ending the trip with its bonus", () => {
    const now = T0 + 11 * MIN;
    const { trip } = run(onWalk(), { type: "arrived", now });
    expect(trip!.legs[1].status).toBe("done");
    expect(trip!.legs[2].status).toBe("waiting");
    // Not a second time: the train is still to be boarded.
    expect(tripStep(trip!, { type: "arrived", now }).trip!.legs[2].status).toBe("waiting");

    const last = run(startTrip(plan(bus, walkEnd), "X", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN }).trip!;
    const end = run(last, { type: "arrived", now });
    expect(end.trip).toBeNull();
    expect(closeFx(end.effects)[0]).toMatchObject({ finishBonus: true, entry: { finished: true, to: "X" } });
  });

  it("ignore endWalk unless a walk is current with a vehicle leg after it", () => {
    const waiting = startTrip(plan(bus, walk, train), "X", T0, emptyCollection());
    expect(tripStep(waiting, { type: "endWalk", now: T0 }).trip!.legs[0].status).toBe("waiting");
    const boarded = run(waiting, board(T0)).trip!;
    expect(tripStep(boarded, { type: "endWalk", now: T0 }).trip!.legs[0].status).toBe("riding");
    const last = run(startTrip(plan(bus, walkEnd), "X", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN }).trip!;
    expect(tripStep(last, { type: "endWalk", now: T0 + 11 * MIN }).trip!.legs[1].status).toBe("riding");
  });
});

describe("the time estimate", () => {
  const boarded = () => run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), board(T0)).trip!;

  it("catches up on a tick, capped before the alighting stop", () => {
    expect(run(boarded(), { type: "tick", now: T0 + 5 * MIN }).trip!.legs[0].reached).toBe(2); // 1 km
    const { trip, effects } = run(boarded(), { type: "tick", now: T0 + 60 * MIN });
    expect(trip!.legs[0]).toMatchObject({ status: "riding", reached: 3 });
    expect(legFx(effects)).toEqual([]);
  });

  it("waits while a good fix arrived in the last 30 s", () => {
    const { trip } = run(boarded(), { type: "fix", fix: fixOn(bus, 0.1, T0 + 10 * MIN), now: T0 + 10 * MIN },
      { type: "tick", now: T0 + 10 * MIN + 29_000 });
    expect(trip!.legs[0].reached).toBe(0);
    expect(run(trip, { type: "tick", now: T0 + 10 * MIN + 30_000 }).trip!.legs[0].reached).toBe(0);
  });

  it("goes on from the last good fix, not from boarding", () => {
    // Late: at 0.1 km after 10 minutes. The bus covers 0.2 km a minute from there.
    const { trip } = run(boarded(), { type: "fix", fix: fixOn(bus, 0.1, T0 + 10 * MIN), now: T0 + 10 * MIN });
    const later = (min: number) => run(trip, { type: "tick", now: T0 + (10 + min) * MIN }).trip!.legs[0].reached;
    expect(later(1)).toBe(0);
    expect(later(3)).toBe(1);
    expect(later(5)).toBe(2);
  });

  it("ends a trip still open 6 h after it started, keeping what was earned", () => {
    const { trip, effects } = run(boarded(), { type: "tick", now: T0 + 6 * 60 * MIN - 1 });
    expect(trip).not.toBeNull();
    expect(closeFx(effects)).toEqual([]);
    const end = run(trip, { type: "tick", now: T0 + 6 * 60 * MIN });
    expect(end.trip).toBeNull();
    expect(legFx(end.effects)).toHaveLength(1);
    expect(legFx(end.effects)[0].km).toBe(2);
    const [close] = closeFx(end.effects);
    expect(close.finishBonus).toBe(false);
    // Boarded, and as far as the ride got: the train after it was never boarded.
    expect(close.rode).toEqual([{ leg: 0, reached: 3 }]);
    expect(close.entry).toMatchObject({ at: T0, to: "B3", legs: ["bus:155"], km: 2, finished: false, noPoints: false,
      points: legFx(end.effects)[0].points });
  });
});

describe("tapping", () => {
  const boarded = (...legs: TripLeg[]) =>
    run(startTrip(plan(...(legs.length ? legs : [bus, walk, train])), "Dest", T0, emptyCollection()), board(T0)).trip!;
  const next = (now: number): TripEvent => ({ type: "nextStop", now });
  const mine = (now: number): TripEvent => ({ type: "myStop", now });

  it("'I'm at the next stop' goes at most 2 stops ahead of the time estimate", () => {
    const { trip } = run(boarded(), next(T0), next(T0), next(T0));
    expect(trip!.legs[0].reached).toBe(2);
  });

  it("'I'm at the next stop' leaves the alighting stop to 'This is my stop'", () => {
    const { trip } = run(boarded(), { type: "tick", now: T0 + 19 * MIN }, next(T0 + 19 * MIN));
    expect(trip!.legs[0]).toMatchObject({ status: "riding", reached: 3 });
  });

  it("'This is my stop' early credits only up to the time estimate", () => {
    const { trip, effects } = run(boarded(), mine(T0 + 4 * MIN)); // 20%: 0.8 km
    expect(trip!.legs[0]).toMatchObject({ status: "done", reached: 1 });
    expect(legFx(effects)[0].km).toBe(0.5);
    expect(trip!.legs[1].status).toBe("riding");
  });

  it("'This is my stop' after 30% of the leg credits it in full", () => {
    const { effects } = run(boarded(), mine(T0 + 8 * MIN)); // 40%
    expect(legFx(effects)[0].km).toBe(4);
  });

  it("'This is my stop' early keeps what location reached, short of confirming the end", () => {
    const t = boarded(bus, walk, train);
    // 150 m from the alighting stop: outside the 100 m that confirms it.
    const { effects } = run(t, { type: "fix", fix: fixOn(bus, 3.85, T0 + 2 * MIN), now: T0 + 2 * MIN }, mine(T0 + 2 * MIN));
    expect(legFx(effects)[0].km).toBe(2);
  });

  it("'This is my stop' on the last leg finishes the trip", () => {
    const { trip, effects } = run(boarded(bus), mine(T0 + 10 * MIN));
    expect(trip).toBeNull();
    const [close] = closeFx(effects);
    expect(close.finishBonus).toBe(true);
    const award = legFx(effects)[0];
    expect(close.entry).toMatchObject({ to: "Dest", finished: true, noPoints: false, legs: ["bus:155"], km: 4,
      points: award.points + 50 });
    // The leg is saved before the trip closes.
    expect(effects.findIndex((f) => f.type === "leg")).toBeLessThan(effects.findIndex((f) => f.type === "close"));
  });

  it("with a walk after the last vehicle, finishes when the walk ends", () => {
    const after = run(boarded(bus, walkEnd), mine(T0 + 10 * MIN));
    expect(after.trip!.legs[1]).toMatchObject({ status: "riding", startedAt: T0 + 10 * MIN });
    expect(closeFx(after.effects)).toEqual([]);
    const { trip, effects } = run(after.trip, { type: "tick", now: T0 + 14 * MIN });
    expect(trip).toBeNull();
    expect(closeFx(effects)[0]).toMatchObject({ finishBonus: true, entry: { to: "Dest", finished: true } });
  });

  it("ignores taps while no vehicle leg is riding", () => {
    const t = startTrip(plan(bus), "X", T0, emptyCollection());
    for (const e of [next(T0), mine(T0), { type: "devAdvance" } as const]) {
      const r = tripStep(t, e);
      expect(r.trip!.legs[0]).toMatchObject({ status: "waiting", reached: 0 });
      expect(r.effects).toEqual([]);
    }
  });

  it("'Fast-forward' moves one stop past every cap and counts as evidence", () => {
    const dev: TripEvent = { type: "devAdvance" };
    const { trip } = run(boarded(), dev, dev, dev);
    expect(trip!.legs[0]).toMatchObject({ status: "riding", reached: 3, evidence: "dev" });
    const r = run(trip, mine(T0)); // dev evidence: full credit at once
    expect(legFx(r.effects)[0].km).toBe(4);
    const end = run(boarded(), dev, dev, dev, dev, dev);
    expect(end.trip!.legs[0]).toMatchObject({ status: "riding", reached: 4 });
    expect(legFx(end.effects)).toEqual([]);
  });
});

describe("ending early", () => {
  it("before boarding discards the trip", () => {
    expect(tripStep(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), { type: "endHere", now: T0 + MIN }))
      .toEqual({ trip: null, effects: [] });
  });

  it("a trip of walking only is discarded when the walk ends, earning nothing", () => {
    const t = startTrip(plan(walk), "X", T0, emptyCollection());
    expect(tripStep(t, { type: "tick", now: T0 + 5 * MIN })).toEqual({ trip: null, effects: [] });
    const now = T0 + MIN;
    expect(tripStep(t, { type: "fix", fix: fixOn(walk, 0.3, now), now })).toEqual({ trip: null, effects: [] });
  });

  it("while riding the second vehicle credits it to where it is and nothing later", () => {
    const t = startTrip(plan(bus, walk, train, walkEnd), "Dest", T0, emptyCollection());
    const { trip, effects } = run(t, board(T0), { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN },
      { type: "tick", now: T0 + 15 * MIN }, board(T0 + 16 * MIN),
      { type: "fix", fix: fixOn(train, 3.2, T0 + 20 * MIN), now: T0 + 20 * MIN },
      { type: "endHere", now: T0 + 21 * MIN });
    expect(trip).toBeNull();
    const awards = legFx(effects);
    expect(awards.map((a) => a.km)).toEqual([4, 3]);
    expect(awards[1]).toMatchObject({ change: true, firstRide: true, newStops: ["mrt:M1"] });
    const [close] = closeFx(effects);
    expect(close.finishBonus).toBe(false);
    expect(close.entry).toMatchObject({ to: "M1", legs: ["bus:155", "mrt:EW"], km: 7, finished: false,
      points: awards[0].points + awards[1].points });
  });

  it("while waiting for the next vehicle awards nothing more and names the last stop reached", () => {
    const { trip, effects } = run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN }, { type: "tick", now: T0 + 15 * MIN },
      { type: "endHere", now: T0 + 16 * MIN });
    expect(trip).toBeNull();
    expect(legFx(effects)).toHaveLength(1);
    expect(closeFx(effects)[0].entry).toMatchObject({ to: "W1", legs: ["bus:155"] });
  });

  it("does not change the trip it was given", () => {
    const t = run(startTrip(plan(bus, walk, train), "X", T0, emptyCollection()), board(T0)).trip!;
    const copy = structuredClone(t);
    tripStep(t, { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN });
    tripStep(t, { type: "endHere", now: T0 + MIN });
    expect(t).toEqual(copy);
  });
});

describe("a trip without location (noPoints)", () => {
  it("earns nothing, toasts nothing and closes with 0 points and no finish bonus", () => {
    const t = startTrip(plan(bus, walk, train), "Dest", T0, emptyCollection());
    const { trip, effects } = run(t, board(T0, "none"),
      { type: "nextStop", now: T0 }, { type: "myStop", now: T0 + 10 * MIN },
      { type: "tick", now: T0 + 15 * MIN }, board(T0 + 16 * MIN, "none"), { type: "myStop", now: T0 + 30 * MIN });
    expect(trip).toBeNull();
    expect(legFx(effects)).toEqual([]);
    expect(toasts(effects)).toEqual([]);
    const [close] = closeFx(effects);
    expect(close.finishBonus).toBe(false);
    expect(close.entry).toMatchObject({ to: "Dest", points: 0, noPoints: true, finished: true,
      legs: ["bus:155", "mrt:EW"] });
  });

  it("losing location for a later vehicle keeps the earlier leg's points in the log", () => {
    const { effects } = run(startTrip(plan(bus, walk, train), "Dest", T0, emptyCollection()), board(T0),
      { type: "fix", fix: fixOn(bus, 4, T0 + 10 * MIN), now: T0 + 10 * MIN }, { type: "tick", now: T0 + 15 * MIN },
      board(T0 + 16 * MIN, "none"), { type: "myStop", now: T0 + 30 * MIN });
    const awards = legFx(effects);
    expect(awards).toHaveLength(1);
    expect(toasts(effects)).not.toContain("Smooth change! 🎉 +20 XP");
    expect(closeFx(effects)[0]).toMatchObject({ finishBonus: false,
      entry: { points: awards[0].points, noPoints: true, finished: true } });
  });

  it("sets noPoints on the trip at the board", () => {
    const { trip } = run(startTrip(plan(bus), "X", T0, emptyCollection()), board(T0, "none"));
    expect(trip!.noPoints).toBe(true);
    expect(trip!.legs[0]).toMatchObject({ status: "riding", evidence: "none" });
  });
});
