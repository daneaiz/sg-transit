import { busRoutes, pointAtKm, ridePlan, type NextBus } from '@transport/shared';
import { findLeft, hasLeft, leftAgo, stopAhead } from './leftBus';

const route = busRoutes['65'][0];
const leg = ridePlan('65', route.stops[10], route.stops[route.stops.length - 1])!.legs[0];
const bus = (km?: number): NextBus =>
  ({ eta: '2026-12-28T05:00:00Z', load: 'SEA', wheelchair: true, type: 'DD', ...(km === undefined ? {} : pointAtKm(leg, km)) });

describe('hasLeft', () => {
  const now = 1_000_000;
  it('is when the first bus was due and a later one takes its place', () => {
    expect(hasLeft(now - 50_000, now + 700_000, now)).toBe(true);
    expect(hasLeft(now - 50_000, now + 21_000, now)).toBe(true);
    expect(hasLeft(now - 50_000, null, now)).toBe(true);
  });
  it('is not when its own time moves, or it was not due yet', () => {
    expect(hasLeft(now - 33_000, now - 5_000, now)).toBe(false);
    expect(hasLeft(now + 300_000, now + 420_000, now)).toBe(false);
    expect(hasLeft(null, now, now)).toBe(false);
  });
  it('is not when that was a while ago', () => expect(hasLeft(now - 600_000, now + 60_000, now)).toBe(false));
});

describe('a bus that left', () => {
  it('is asked about at a stop it has not passed yet, where it has times', () => {
    const ahead = leg.stops.find((s) => s.code === stopAhead(leg))!;
    expect(ahead.km).toBeGreaterThanOrEqual(1);
    expect(stopAhead({ ...leg, stops: leg.stops.slice(0, 3) })).toBe(leg.stops[1].code);
    expect(stopAhead({ ...leg, stops: leg.stops.slice(0, 2) })).toBe(leg.stops[1].code);
  });
  it('is the one about where it should be, and not the next bus', () => {
    expect(findLeft([bus(0.24), bus()], leg, null, 30_000)?.km).toBeCloseTo(0.24, 1);
    expect(findLeft([bus(2.5)], leg, null, 30_000)).toBeNull();
    expect(findLeft([bus(0.24)], leg, pointAtKm(leg, 0.24), 30_000)).toBeNull();
    expect(findLeft([bus()], leg, null, 30_000)).toBeNull();
    // The next one, close behind.
    expect(findLeft([bus(0.3), bus(0)], leg, null, 30_000)?.km).toBeCloseTo(0.3, 1);
  });
  it('is found when the map opens just after', () => {
    expect(leftAgo([bus(0.1)], leg, null)! / 1000).toBeCloseTo(21, -1);
    expect(leftAgo([bus(0.5)], leg, null)).toBeNull();
    expect(leftAgo([bus(0)], leg, null)).toBeNull();
    expect(leftAgo([bus(0.1)], leg, pointAtKm(leg, 0.1))).toBeNull();
  });
});
