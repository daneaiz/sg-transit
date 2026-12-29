import { describe, expect, it } from "vitest";
import { alertText, alertWalk, busToTell, startWatch, watchStep, type BusAlertKind } from "../src/busAlert";
import type { NextBus } from "../src/types";

const T = Date.parse("2026-12-29T10:00:00+08:00");
const MIN = 60_000;
const bus = (min: number, now = T): NextBus => ({ eta: new Date(now + min * MIN).toISOString(), load: "SEA", wheelchair: true, type: "SD" });
const buses = (...mins: number[]) => mins.map((m) => bus(m));

/** Runs a whole watch. at: the times LTA gives at a moment, in minutes after T. Returns what was said, and when. */
function run(eta: number, walk: number, at: (min: number) => number[] | null) {
  let s = startWatch(T + eta * MIN, walk), now = T, looks = 0;
  const said: [BusAlertKind, number, number][] = [];
  for (;;) {
    const times = at((now - T) / MIN);
    const step = watchStep(s, walk, times && times.map((m) => bus(m)), now);
    looks++;
    if (step.alert) said.push([step.alert, Math.round((now - T) / MIN * 10) / 10, Math.round((step.state.eta - now) / MIN)]);
    if (step.waitMs === null || looks > 300) return { said, looks, ended: (now - T) / MIN };
    s = step.state;
    now += step.waitMs;
  }
}

describe("busToTell", () => {
  it("skips a bus that is all but here", () => {
    expect(busToTell(buses(1, 13, 25), T, 0)).toEqual(bus(13));
    expect(busToTell(buses(5, 16, 27), T, 0)).toEqual(bus(5));
  });
  it("skips a bus the rider cannot walk to in time", () => expect(busToTell(buses(5, 16, 27), T, 8)).toEqual(bus(16)));
  it("has none when none is far enough", () => expect(busToTell(buses(1, 2), T, 0)).toBeNull());
});

it("counts on a walk only when it is one", () => {
  expect([null, 0, 2, 3, 30, 31].map(alertWalk)).toEqual([0, 0, 0, 3, 30, 0]);
});

describe("watchStep", () => {
  it("tells when to go, then when the bus is near", () => {
    const { said, looks } = run(16, 8, () => [16, 27]);
    expect(said.map(([kind, , left]) => [kind, left])).toEqual([["leave", 10], ["soon", 2]]);
    expect(looks).toBeLessThan(20);
  });
  it("tells once at the stop", () => expect(run(5, 0, () => [5, 16]).said.map(([k]) => k)).toEqual(["soon"]));
  it("follows a bus that is late", () => {
    const { said } = run(10, 0, (m) => [10 + Math.min(m, 7) * 0.6, 30]);
    expect(said).toHaveLength(1);
    expect(said[0][2]).toBe(2);
    expect(said[0][1]).toBeGreaterThan(11);
  });
  it("follows a bus that is early", () => {
    const { said } = run(16, 0, (m) => [m < 2 ? 16 : 12, 27]);
    expect(said[0][1]).toBeLessThan(10.5);
  });
  it("goes by the last time known while LTA does not answer", () => {
    expect(run(10, 0, (m) => (m < 3 ? [10] : null)).said).toEqual([["soon", expect.closeTo(7.8, 0), 2]]);
  });
  it("is not thrown by a bus missing for one look", () => {
    let n = 0;
    expect(run(12, 0, () => (++n === 2 ? [24] : [12, 24])).said[0][1]).toBeLessThan(10.5);
  });
  it("goes on to the bus after one that was taken off", () => {
    const { said } = run(12, 0, (m) => (m < 1 ? [12, 24] : [24]));
    expect(said.map(([k, , left]) => [k, left])).toEqual([["soon", 2]]);
    expect(said[0][1]).toBeGreaterThan(21);
  });
  it("says nothing about a bus that is gone", () => {
    expect(watchStep(startWatch(T - 3 * MIN, 0), 0, [], T)).toMatchObject({ alert: null, waitMs: null });
  });
  it("tells at once when it is already time to go", () => expect(run(9, 8, () => [9]).said[0][0]).toBe("leave"));
});

it("words the alerts", () => {
  expect(alertText("leave", "70", "MacPherson Stn Exit C", T + 10 * MIN, 8, T).body).toBe("Bus 70 reaches MacPherson Stn Exit C in 10 min. It’s an 8 min walk.");
  expect(alertText("soon", "70", "MacPherson Stn Exit C", T + 2.1 * MIN, 0, T).title).toBe("Bus 70 is 2 min away 👀");
});
