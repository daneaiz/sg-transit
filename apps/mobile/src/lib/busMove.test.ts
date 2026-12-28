import { creep, goesOn, guessAt, HOLD_MS, LATE_MS, reportOf } from './busMove';

const MIN = 60_000;

describe('a bus between two updates', () => {
  it('was at its place a while before that comes in, and gets to the stop on time', () => {
    const r = reportOf(3, 5, LATE_MS, 10 * MIN);
    expect(guessAt(r, 5, 0)).toBe(3);
    expect(guessAt(r, 5, LATE_MS)).toBeCloseTo(3.1);
    expect(guessAt(reportOf(4.9, 5, 0, 20_000), 5, 20_000)).toBeCloseTo(5);
  });
  it('stands still when no new place comes', () => {
    const r = reportOf(3, 5, LATE_MS, 10 * MIN);
    expect(guessAt(r, 5, 10 * MIN)).toBe(guessAt(r, 5, HOLD_MS));
  });
  it('never passes the stop, nor races when it is late', () => {
    expect(guessAt(reportOf(4.9, 5, 0, -MIN), 5, HOLD_MS)).toBe(5);
    expect(guessAt(reportOf(1, 5, LATE_MS, 1000), 5, 30_000)).toBeCloseTo(1.5);
  });
  it('is another bus when it is well further back', () => {
    const at = (km: number) => reportOf(km, 5, 0, 10 * MIN);
    expect(goesOn(at(3), at(2.95))).toBe(true);
    expect(goesOn(at(3), at(2.5))).toBe(false);
  });
  it('inches forward, never back, with uneven updates', () => {
    // Really 5 m a second, told every 20 s, about 25 s late and sometimes more.
    let shown = 0, report = reportOf(0, 5, 0, 1000_000), most = 0;
    for (let now = 0; now < 200_000; now += 50) {
      const there = Math.max(now - 25_000, 0) * 5e-6;
      if (now > 0 && now % 20_000 === 0) report = reportOf(Math.max(there - (now % 40_000 ? 0.04 : 0), 0), 5, now, 1000_000);
      const next = creep(shown, guessAt(report, 5, now), 50);
      expect(next).toBeGreaterThanOrEqual(shown);
      // Not while the first places still say it has not set off.
      if (now > 60_000) most = Math.max(most, next - shown);
      shown = next;
      // Where it really is, not where it is said to be.
      if (now > 60_000) expect(Math.abs(shown - now * 5e-6)).toBeLessThan(0.07);
    }
    // Never faster than about 60 km/h, where it used to leap 100 m at once.
    expect(most).toBeLessThan(0.00085);
  });
});
