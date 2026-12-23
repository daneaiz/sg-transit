import { distanceKm, sampleSeconds, sampleTime, SPEED_UP } from '@transport/shared';
import { SAMPLE_PLAN } from './samplePlan';

describe('SAMPLE_PLAN', () => {
  it('is a walk, bus 33, a walk, then the EW line to Tampines', () => {
    expect(SAMPLE_PLAN.legs.map((l) => [l.mode, l.service])).toEqual([['walk', ''], ['bus', '33'], ['walk', ''], ['mrt', 'EW']]);
    expect(SAMPLE_PLAN.legs[3].towards).toBe('Tampines');
  });

  it('plays in about 2 minutes at the default speed-up', () => {
    const realS = sampleSeconds(SAMPLE_PLAN) / SPEED_UP;
    expect(realS).toBeGreaterThan(100);
    expect(realS).toBeLessThan(140);
    expect(sampleTime(0, realS * 1000)).toBe(sampleSeconds(SAMPLE_PLAN) * 1000);
  });

  it('has lines that start at the boarding stop and end at the alighting stop, so fixes match the stops', () => {
    for (const leg of SAMPLE_PLAN.legs) {
      const [first, last] = [leg.line[0], leg.line[leg.line.length - 1]];
      expect(distanceKm({ lat: first[0], lng: first[1] }, leg.stops[0])).toBeLessThan(0.05);
      expect(distanceKm({ lat: last[0], lng: last[1] }, leg.stops[leg.stops.length - 1])).toBeLessThan(0.05);
    }
  });
});
