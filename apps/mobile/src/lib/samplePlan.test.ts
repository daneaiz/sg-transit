import {
  BOARD_PAUSE_S, boardingStep, distanceKm, emptyCollection, sampleFixFor, sampleSeconds, sampleTime, SPEED_UP, startTrip,
  tripStep, type BoardingState,
} from '@transport/shared';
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

  it("gives the real boarding gate moving evidence on the bus leg, from the simulator's fixes", () => {
    const T0 = 1_800_000_000_000;
    const at = (s: number) => T0 + s * 1000;
    // The walk to the stop ended at 3 virtual minutes: the bus leg is current and waiting from then.
    const trip = tripStep(startTrip(SAMPLE_PLAN, 'Tampines', T0, emptyCollection(), { sample: true }),
      { type: 'endWalk', now: at(180) }).trip!;
    const bus = SAMPLE_PLAN.legs[1];
    expect(trip.plan.legs[trip.leg]).toBe(bus);

    let st: BoardingState = {};
    // A fix about every real second: 12 virtual seconds.
    for (let s = 180; s <= 180 + BOARD_PAUSE_S + 36; s += 12) {
      st = boardingStep(st, bus, sampleFixFor(trip, at(s), at(180)), at(s));
      if (s < 180 + BOARD_PAUSE_S) expect(st.evidence).toBeUndefined();
    }
    expect(st.evidence).toEqual({ kind: 'moving', at: expect.any(Number) });
    expect(st.evidence!.at).toBeGreaterThan(at(180 + BOARD_PAUSE_S));
  });
});
