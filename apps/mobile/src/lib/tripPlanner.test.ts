import type { TripLeg, TripMode, TripPlan } from '@transport/shared';
import { legLabel, lineColor, offerablePlans } from './tripPlanner';

const leg = (mode: TripMode, service: string, minutes = 5): TripLeg => ({
  mode, service, minutes, towards: 'X', km: 1, line: [], stops: [],
});
const plan = (...legs: TripLeg[]): TripPlan => ({ minutes: 10, walkMinutes: 0, changes: 0, legs });

describe('legLabel', () => {
  it('names the bus, the line or the walk', () => {
    expect(legLabel(leg('bus', '155'))).toBe('Bus 155');
    expect(legLabel(leg('mrt', 'EW'))).toBe('EW line');
    expect(legLabel(leg('walk', '', 3))).toBe('Walk 3 min');
  });
});

describe('lineColor', () => {
  it('gives the line colour, or the fallback for an unknown code', () => {
    expect(lineColor('EW')).toBe('#009645');
    expect(lineColor('ZZ')).toBe('#5b6661');
  });
});

describe('offerablePlans', () => {
  it('drops walk-only plans', () => {
    const bus = plan(leg('walk', ''), leg('bus', '155'));
    const mrt = plan(leg('mrt', 'EW'));
    expect(offerablePlans([plan(leg('walk', '')), bus, plan(), mrt])).toEqual([bus, mrt]);
  });

  it('keeps at most three, counted after dropping', () => {
    const p = plan(leg('bus', '1'));
    expect(offerablePlans([plan(leg('walk', '')), p, p, p, p])).toHaveLength(3);
  });
});
