import { describe, expect, it } from "vitest";
import {
  BOARD_PAUSE_S, boardingStep, distanceKm, emptyCollection, pointAtKm, rideClockNow, sampleFixFor, sampleSeconds,
  sampleTime, SPEED_UP, startTrip, tripStep,
  type ActiveTrip, type BoardingState, type Fix, type TripEffect, type TripLeg, type TripPlan,
} from "../src";

// Kilometres north and east of a point in Singapore.
const KM = 6371 * Math.PI / 180;
const pt = (north: number, east: number): [number, number] =>
  [1.35 + north / KM, 103.8 + east / (KM * Math.cos(1.35 * Math.PI / 180))];

const leg = (mode: TripLeg["mode"], from: [number, number], to: [number, number], stopKm: number[],
  minutes: number, prefix: string): TripLeg => {
  const l: TripLeg = {
    mode, service: mode === "bus" ? "33" : mode === "mrt" ? "EW" : "", towards: "", minutes,
    km: stopKm[stopKm.length - 1], line: [from, to], stops: [],
  };
  l.stops = stopKm.map((k, i) => ({ code: `${prefix}${i}`, name: `${prefix}${i}`, km: k, ...pointAtKm(l, k) }));
  l.towards = l.stops[l.stops.length - 1].name;
  return l;
};

// The sample's shape and minutes: walk 3, bus 5, walk 1, MRT 12.
const walk1 = leg("walk", pt(0, -0.15), pt(0, 0), [0, 0.15], 3, "A");
const bus = leg("bus", pt(0, 0), pt(0, 1.3), [0, 0.25, 0.4, 0.95, 1.3], 5, "B");
const walk2 = leg("walk", pt(0, 1.3), pt(0.06, 1.3), [0, 0.06], 1, "W");
const train = leg("mrt", pt(0.06, 1.3), pt(0.06, 9.06), [0, 2, 3.8, 6.3, 7.76], 12, "M");
const PLAN: TripPlan = { minutes: 22, walkMinutes: 3, changes: 1, legs: [walk1, bus, walk2, train] };

const T0 = 1_800_000_000_000;
const S = 1000;
// Where each leg starts, in virtual seconds from the start.
const BUS_AT = 3 * 60, BUS_GO = BUS_AT + BOARD_PAUSE_S;
const MRT_AT = BUS_GO + 5 * 60 + 60, MRT_GO = MRT_AT + BOARD_PAUSE_S, END = MRT_GO + 12 * 60;
/** A fix every 12 virtual seconds: about one a second at the default speed-up. */
const STEP_S = 12;

/** The trip as the machine has it after these events, all on virtual time. */
function play(...events: Parameters<typeof tripStep>[1][]): ActiveTrip {
  let t = startTrip(PLAN, "M4", T0, emptyCollection(), { sample: true });
  for (const e of events) t = tripStep(t, e).trip!;
  return t;
}
const at = (s: number) => T0 + s * S;
/** The bus leg current and waiting, its walk ended at virtual second s. */
const busWaiting = (s: number) => play({ type: "endWalk", now: at(s) });
/** Feeds the boarding gate the sample's fixes (null too, as clock ticks) from..to virtual seconds. */
function gate(t: ActiveTrip, l: TripLeg, waitSince: number, from: number, to: number, st: BoardingState = {}) {
  for (let s = from; s <= to; s += STEP_S) st = boardingStep(st, l, sampleFixFor(t, at(s), waitSince), at(s));
  return st;
}

describe("sampleTime", () => {
  it("runs the virtual clock SPEED_UP times faster from the start", () => {
    expect(sampleTime(T0, T0)).toBe(T0);
    expect(sampleTime(T0, T0 + 10 * S)).toBe(T0 + 10 * S * SPEED_UP);
    expect(sampleTime(T0, T0 + 10 * S, 2)).toBe(T0 + 20 * S);
  });

  it("plays a trip of the sample's length in about 2 minutes", () => {
    expect(sampleSeconds(PLAN)).toBe(END);
    const virtual = (sampleTime(T0, T0 + 120 * S) - T0) / S;
    expect(Math.abs(virtual - END) / END).toBeLessThan(0.1);
  });
});

describe("rideClockNow", () => {
  it("is real time for a real trip, or no trip", () => {
    const real = startTrip(PLAN, "M4", T0, emptyCollection());
    expect(rideClockNow(real, T0 + 10 * S)).toBe(T0 + 10 * S);
    expect(rideClockNow(null, T0 + 10 * S)).toBe(T0 + 10 * S);
  });

  it("is the sample's virtual time for a sample trip", () => {
    expect(rideClockNow(play(), T0 + 10 * S)).toBe(sampleTime(T0, T0 + 10 * S));
  });
});

describe("sampleFixFor", () => {
  it("is a good, accurate fix taken now", () => {
    expect(sampleFixFor(play(), at(30), T0)).toMatchObject({ accuracy: 10, at: at(30) });
  });

  it("walks a walk leg at its planned pace from when the walk started, then stands at its end", () => {
    const f = sampleFixFor(play(), at(90), at(60))!;
    expect(distanceKm(f, walk1.stops[0])).toBeCloseTo(0.075, 2);
    expect(f.speed).toBeCloseTo(150 / 180, 3);
    const after = sampleFixFor(play(), at(400), at(400))!;
    expect(distanceKm(after, walk1.stops[1])).toBeLessThan(0.005);
    expect(after.speed).toBe(0);
  });

  it("waits still at a waiting vehicle leg's boarding stop for the pause, timed from waitSince", () => {
    const t = busWaiting(100);
    for (const s of [100, 100 + BOARD_PAUSE_S - 1]) {
      const f = sampleFixFor(t, at(s), at(100))!;
      expect(distanceKm(f, bus.stops[0])).toBeLessThan(0.1);
      expect(f.speed).toBe(0);
    }
  });

  it("then sets off along the line at the leg's planned speed, over 10 km/h", () => {
    const t = busWaiting(100), go = 100 + BOARD_PAUSE_S;
    const f = sampleFixFor(t, at(go + 60), at(100))!;
    expect(distanceKm(f, pointAtKm(bus, 1.3 / 5))).toBeLessThan(0.005);
    expect(f.speed).toBeCloseTo(1300 / 300, 3);
    expect(f.speed!).toBeGreaterThan(10 / 3.6);
    // 10 s after setting off it is still within the 100 m start radius.
    expect(distanceKm(sampleFixFor(t, at(go + 10), at(100))!, bus.stops[0])).toBeLessThan(0.1);
  });

  it("positions a riding leg from its boarding time, not from when it became current", () => {
    const t = tripStep(busWaiting(100), { type: "board", at: at(1000), evidence: "moving" }).trip!;
    const f = sampleFixFor(t, at(1060), at(100))!;
    expect(distanceKm(f, pointAtKm(bus, 1.3 / 5))).toBeLessThan(0.005);
    // Past the leg's planned time it stands at the alighting stop.
    const end = sampleFixFor(t, at(5000), at(100))!;
    expect(distanceKm(end, bus.stops[bus.stops.length - 1])).toBeLessThan(0.005);
    expect(end.speed).toBe(0);
  });

  it("drops fixes once a train leaves its first station, until it arrives", () => {
    const waiting = play({ type: "endWalk", now: at(0) }, { type: "board", at: at(0), evidence: "moving" },
      { type: "myStop", now: at(400) }, { type: "endWalk", now: at(400) });
    expect(waiting.plan.legs[waiting.leg].mode).toBe("mrt");
    const go = 400 + BOARD_PAUSE_S;
    expect(distanceKm(sampleFixFor(waiting, at(go - 1), at(400))!, train.stops[0])).toBeLessThan(0.2);
    expect(sampleFixFor(waiting, at(go + 1), at(400))).toBeNull();

    const riding = tripStep(waiting, { type: "board", at: at(go), evidence: "underground" }).trip!;
    for (const s of [go + 1, go + 300, go + 12 * 60 - 1]) expect(sampleFixFor(riding, at(s), at(400))).toBeNull();
    const arrived = sampleFixFor(riding, at(go + 12 * 60), at(400))!;
    expect(distanceKm(arrived, train.stops[train.stops.length - 1])).toBeLessThan(0.01);
    expect(arrived.speed).toBe(0);
  });

  it("is null for a plan with no legs", () => {
    expect(sampleFixFor(startTrip({ ...PLAN, legs: [] }, "M4", T0, emptyCollection(), { sample: true }), T0, T0))
      .toBeNull();
  });
});

describe("the boarding gate on the sample's fixes", () => {
  it("finds moving evidence for the bus soon after the pause", () => {
    const t = busWaiting(100), go = 100 + BOARD_PAUSE_S;
    expect(gate(t, bus, at(100), 100, go - 1).evidence).toBeUndefined();
    const st = gate(t, bus, at(100), 100, go + 30);
    expect(st.evidence?.kind).toBe("moving");
    expect(st.evidence!.at).toBeGreaterThanOrEqual(at(go));
    expect(st.evidence!.at).toBeLessThanOrEqual(at(go + STEP_S));
  });

  it("still unlocks for a slow rider, whose bus leg became current at 3x its planned time", () => {
    const late = 3 * (BOARD_PAUSE_S + 5 * 60);
    const t = busWaiting(late);
    const st = gate(t, bus, at(late), late, late + BOARD_PAUSE_S + 30);
    expect(st.evidence?.kind).toBe("moving");
    // Tapped "I've boarded" at 3x the leg's time after the unlock: the evidence holds, and the ride then plays out.
    const tap = late + 3 * (BOARD_PAUSE_S + 5 * 60);
    const held = gate(t, bus, at(late), late + BOARD_PAUSE_S + 30, tap, st);
    expect(held.evidence).toEqual(st.evidence);
    const r = tripStep(t, { type: "board", at: held.evidence!.at, evidence: held.evidence!.kind });
    expect(r.trip!.legs[r.trip!.leg]).toMatchObject({ status: "riding", evidence: "moving" });
  });

  it("replays the pause on a resume, so a gate started afresh proves boarding again", () => {
    const t = busWaiting(100);
    // The app comes back long after the bus left: the bus waits at the stop again, then sets off.
    const back = 2000;
    const f = sampleFixFor(t, at(back), at(back))!;
    expect(distanceKm(f, bus.stops[0])).toBeLessThan(0.1);
    expect(f.speed).toBe(0);
    expect(gate(t, bus, at(back), back, back + BOARD_PAUSE_S - 1).evidence).toBeUndefined();
    expect(gate(t, bus, at(back), back, back + BOARD_PAUSE_S + 30).evidence?.kind).toBe("moving");
  });

  it("finds underground evidence for the train 60 s after the last fix at the station", () => {
    const t = play({ type: "endWalk", now: at(0) }, { type: "board", at: at(0), evidence: "moving" },
      { type: "myStop", now: at(400) }, { type: "endWalk", now: at(400) });
    const go = 400 + BOARD_PAUSE_S;
    expect(gate(t, train, at(400), 400, go + 50).evidence).toBeUndefined();
    const st = gate(t, train, at(400), 400, go + 72);
    expect(st.evidence?.kind).toBe("underground");
    expect(st.evidence!.at).toBeGreaterThan(at(go - STEP_S));
    expect(st.evidence!.at).toBeLessThanOrEqual(at(go));
  });
});

describe("a sample trip through the machine", () => {
  it("is marked as a sample, and a trip started without options is not", () => {
    expect(startTrip(PLAN, "M4", T0, emptyCollection(), { sample: true }).sample).toBe(true);
    expect("sample" in startTrip(PLAN, "M4", T0, emptyCollection())).toBe(false);
  });

  it("plays to the end on virtual time, following the trip, with a rider slow to tap \"I've boarded\"", () => {
    let t: ActiveTrip | null = startTrip(PLAN, "M4", T0, emptyCollection(), { sample: true });
    const effects: TripEffect[] = [];
    let gateLeg = -1, st: BoardingState = {}, current = 0, waitSince = T0, seenAt: number | null = null;
    const step = (e: Parameters<typeof tripStep>[1]) => {
      const r = tripStep(t!, e);
      t = r.trip;
      effects.push(...r.effects);
    };

    for (let s = 0; t && s <= 4 * END; s += STEP_S) {
      const now = at(s);
      if (t.leg !== current) [current, waitSince] = [t.leg, now];
      const f: Fix | null = sampleFixFor(t, now, waitSince);
      const cur = t.plan.legs[t.leg], state = t.legs[t.leg];
      // The gate watches the waiting vehicle leg, or the one after the walk under way.
      const watch = cur.mode !== "walk" ? (state.status === "waiting" ? t.leg : -1) : t.leg + 1;
      if (watch !== gateLeg) [gateLeg, st, seenAt] = [watch, {}, null];
      if (watch >= 0 && t.plan.legs[watch]) st = boardingStep(st, t.plan.legs[watch], f, now);
      if (st.evidence) seenAt ??= now;
      if (st.evidence && cur.mode === "walk" && watch === t.leg + 1) step({ type: "endWalk", now });
      // The rider taps a good while after the button unlocks.
      else if (st.evidence && watch === t.leg && now - seenAt! >= 3 * 60 * S) {
        step({ type: "board", at: st.evidence.at, evidence: st.evidence.kind });
      }
      if (!t) break;
      step(f ? { type: "fix", fix: f, now } : { type: "tick", now });
      if (!t) break;
      step({ type: "tick", now });
    }

    expect(t).toBeNull();
    const close = effects.find((e) => e.type === "close");
    expect(close).toMatchObject({ type: "close", finishBonus: true, entry: { finished: true, noPoints: false } });
    const legs = effects.flatMap((e) => (e.type === "leg" ? [e.award] : []));
    expect(legs.map((a) => [a.mode, a.km])).toEqual([["bus", 1.3], ["mrt", 7.76]]);
  });
});
