import { describe, expect, it } from "vitest";
import {
  BOARD_PAUSE_S, boardingStep, distanceKm, emptyCollection, pointAtKm, sampleFix, sampleSeconds, sampleTime,
  SPEED_UP, startTrip, tripStep,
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

const fixAt = (s: number) => sampleFix(PLAN, T0, T0 + s * S);
/** Feeds the boarding gate the sample's fixes (null too, as clock ticks) from..to virtual seconds. */
function gate(l: TripLeg, from: number, to: number): BoardingState {
  let st: BoardingState = {};
  for (let s = from; s <= to; s += STEP_S) st = boardingStep(st, l, fixAt(s), T0 + s * S);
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

describe("sampleFix", () => {
  it("is a good, accurate fix taken now", () => {
    const f = fixAt(30)!;
    expect(f).toMatchObject({ accuracy: 10, at: T0 + 30 * S });
  });

  it("walks a walk leg at its planned pace", () => {
    const f = fixAt(90)!;
    expect(distanceKm(f, walk1.stops[0])).toBeCloseTo(0.075, 2);
    expect(f.speed).toBeCloseTo(150 / 180, 3);
  });

  it("waits at the boarding stop, still, at the start of a vehicle leg's pause", () => {
    for (const s of [BUS_AT, BUS_GO - 1]) {
      const f = fixAt(s)!;
      expect(distanceKm(f, bus.stops[0])).toBeLessThan(0.1);
      expect(f.speed).toBe(0);
    }
  });

  it("then moves along the line at the leg's planned speed, over 10 km/h", () => {
    const f = fixAt(BUS_GO + 60)!;
    expect(distanceKm(f, pointAtKm(bus, 1.3 / 5))).toBeLessThan(0.005);
    expect(f.speed).toBeCloseTo(1300 / 300, 3);
    expect(f.speed!).toBeGreaterThan(10 / 3.6);
    // 10 s after setting off it is still within the 100 m start radius.
    expect(distanceKm(fixAt(BUS_GO + 10)!, bus.stops[0])).toBeLessThan(0.1);
  });

  it("gives the bus leg's boarding gate moving evidence soon after the pause", () => {
    expect(gate(bus, 0, BUS_GO - 1).evidence).toBeUndefined();
    const st = gate(bus, 0, BUS_GO + 30);
    expect(st.evidence?.kind).toBe("moving");
    expect(st.evidence!.at).toBeGreaterThanOrEqual(T0 + BUS_GO * S);
    expect(st.evidence!.at).toBeLessThan(T0 + (BUS_GO + STEP_S) * S);
  });

  it("drops fixes once a train leaves its first station, until it arrives", () => {
    expect(fixAt(MRT_GO - 1)).not.toBeNull();
    expect(distanceKm(fixAt(MRT_GO - 1)!, train.stops[0])).toBeLessThan(0.2);
    for (const s of [MRT_GO + 1, MRT_GO + 300, END - 1]) expect(fixAt(s)).toBeNull();
  });

  it("gives the MRT leg's boarding gate underground evidence 60 s after the last fix at the station", () => {
    const from = MRT_AT - 60;
    expect(gate(train, from, MRT_GO + 50).evidence).toBeUndefined();
    const st = gate(train, from, MRT_GO + 72);
    expect(st.evidence?.kind).toBe("underground");
    expect(st.evidence!.at).toBeGreaterThan(T0 + (MRT_GO - STEP_S) * S);
    expect(st.evidence!.at).toBeLessThanOrEqual(T0 + MRT_GO * S);
  });

  it("sits still at the final stop once the whole trip has played", () => {
    for (const s of [END, END + 3600]) {
      const f = fixAt(s)!;
      expect(distanceKm(f, train.stops[train.stops.length - 1])).toBeLessThan(0.01);
      expect(f.speed).toBe(0);
    }
  });

  it("is null for a plan with no legs", () => {
    expect(sampleFix({ ...PLAN, legs: [] }, T0, T0)).toBeNull();
  });
});

describe("a sample trip through the machine", () => {
  it("is marked as a sample, and a trip started without options is not", () => {
    expect(startTrip(PLAN, "M4", T0, emptyCollection(), { sample: true }).sample).toBe(true);
    expect("sample" in startTrip(PLAN, "M4", T0, emptyCollection())).toBe(false);
  });

  it("plays to the end on virtual time, the rider boarding and tapping \"This is my stop\" themselves", () => {
    let t: ActiveTrip | null = startTrip(PLAN, "M4", T0, emptyCollection(), { sample: true });
    const effects: TripEffect[] = [];
    let gateLeg = -1, st: BoardingState = {};
    const step = (e: Parameters<typeof tripStep>[1]) => {
      const r = tripStep(t!, e);
      t = r.trip;
      effects.push(...r.effects);
    };
    // When each vehicle leg's ride ends, in virtual seconds.
    const arrives = [0, MRT_AT - 60, 0, END];

    for (let s = 0; t && s <= END + 120; s += STEP_S) {
      const now = T0 + s * S, f: Fix | null = fixAt(s);
      const cur = t.plan.legs[t.leg], state = t.legs[t.leg];
      // The gate watches the waiting vehicle leg, or the one after the walk under way.
      const watch = cur.mode !== "walk" ? (state.status === "waiting" ? t.leg : -1) : t.leg + 1;
      if (watch !== gateLeg) [gateLeg, st] = [watch, {}];
      if (watch >= 0 && t.plan.legs[watch]) st = boardingStep(st, t.plan.legs[watch], f, now);
      if (st.evidence && cur.mode === "walk" && watch === t.leg + 1) step({ type: "endWalk", now });
      else if (st.evidence && watch === t.leg) step({ type: "board", at: st.evidence.at, evidence: st.evidence.kind });
      if (!t) break;
      step(f ? { type: "fix", fix: f, now } : { type: "tick", now });
      if (!t) break;
      step({ type: "tick", now });
      const riding = t?.plan.legs[t.leg].mode !== "walk" && t?.legs[t.leg].status === "riding";
      // The rider taps "This is my stop" as the vehicle pulls in.
      if (t && riding && s >= arrives[t.leg] - STEP_S) step({ type: "myStop", now });
    }

    expect(t).toBeNull();
    const close = effects.find((e) => e.type === "close");
    expect(close).toMatchObject({ type: "close", finishBonus: true, entry: { finished: true, noPoints: false } });
    const legs = effects.flatMap((e) => (e.type === "leg" ? [e.award] : []));
    expect(legs.map((a) => [a.mode, a.km])).toEqual([["bus", 1.3], ["mrt", 7.76]]);
  });
});
