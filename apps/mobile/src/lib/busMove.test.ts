import { creep, goesOn, guessAt, HOLD_MS, reportOf } from './busMove';

const MIN = 60_000;

describe('a bus between two updates', () => {
  it('goes at the pace that gets it to the stop on time', () => {
    const r = reportOf(3, 5, 0, 10 * MIN);
    expect(guessAt(r, 5, 0)).toBe(3);
    expect(guessAt(r, 5, MIN / 2)).toBeCloseTo(3.1);
  });
  it('stands still when no new place comes', () => {
    const r = reportOf(3, 5, 0, 10 * MIN);
    expect(guessAt(r, 5, 10 * MIN)).toBe(guessAt(r, 5, HOLD_MS));
  });
  it('never passes the stop, nor races when it is late', () => {
    expect(guessAt(reportOf(4.9, 5, 0, -MIN), 5, HOLD_MS)).toBe(5);
    expect(guessAt(reportOf(1, 5, 0, 1000), 5, 30_000)).toBeCloseTo(1.5);
  });
  it('is another bus when it is well further back', () => {
    const at = (km: number) => reportOf(km, 5, 0, 10 * MIN);
    expect(goesOn(at(3), at(2.95))).toBe(true);
    expect(goesOn(at(3), at(2.5))).toBe(false);
  });
  it('inches forward, never back, with uneven updates', () => {
    // Really 5 m a second, told every 20 s, sometimes behind.
    let shown = 0, report = reportOf(0, 5, 0, 1000_000), most = 0;
    for (let now = 0; now < 200_000; now += 50) {
      if (now > 0 && now % 20_000 === 0) report = reportOf(now * 5e-6 - (now % 40_000 ? 0.04 : 0), 5, now, 1000_000);
      const next = creep(shown, guessAt(report, 5, now), 50);
      expect(next).toBeGreaterThanOrEqual(shown);
      most = Math.max(most, next - shown);
      shown = next;
      expect(Math.abs(shown - now * 5e-6)).toBeLessThan(0.07);
    }
    // Never faster than about 60 km/h, where it used to leap 100 m at once.
    expect(most).toBeLessThan(0.00085);
  });
});
