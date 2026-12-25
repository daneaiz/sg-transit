import { type TripLeg, type TripMode, type TripPlan } from '@transport/shared';
import { chipText, legLabel, legStops, lineColor, newOnTheWay, offerablePlans, planSummary, shouldReplan, boardAt } from './tripPlanner';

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
    expect(lineColor('ZZ')).toBe('#6b6c72');
  });
});

describe('chipText', () => {
  it('puts dark text on light line colours and white on dark ones', () => {
    expect(chipText('#fa9e0d')).toBe('#000'); // Circle Line orange
    expect(chipText('#d42e12')).toBe('#fff'); // North-South red
    expect(chipText('#005ec4')).toBe('#fff');
    expect(chipText('#fed415')).toBe('#000'); // bus yellow
  });
});

it('legStops counts the stops ridden, not the one boarded at', () => {
  const at = (code: string) => ({ code, name: code, lat: 1.3, lng: 103.8, km: 0 });
  expect(legStops({ ...leg('bus', '155'), stops: ['1', '2', '3'].map(at) })).toBe('2 stops');
  expect(legStops({ ...leg('mrt', 'EW'), stops: ['1', '2'].map(at) })).toBe('1 station');
});

it('newOnTheWay says what is new, or nothing', () => {
  expect(newOnTheWay({ newStops: 12, firstRides: 1 })).toBe('12 new stops, 1 first ride');
  expect(newOnTheWay({ newStops: 1, firstRides: 0 })).toBe('1 new stop');
  expect(newOnTheWay({ newStops: 0, firstRides: 0 })).toBeNull();
});

it('planSummary counts the buses and trains', () => {
  expect(planSummary(plan(leg('walk', ''), leg('bus', '155'), leg('mrt', 'EW'), leg('bus', '7')))).toBe('10 min, 2 buses, 1 train');
  expect(planSummary(plan(leg('bus', '155')))).toBe('10 min, 1 bus');
});

describe('offerablePlans', () => {
  it('drops walk-only plans', () => {
    const bus = plan(leg('walk', ''), leg('bus', '155'));
    const mrt = plan(leg('mrt', 'EW'));
    expect(offerablePlans([plan(leg('walk', '')), bus, plan(), mrt])).toEqual([bus, mrt]);
  });

  it('keeps at most eight, counted after dropping', () => {
    const p = plan(leg('bus', '1'));
    expect(offerablePlans([plan(leg('walk', '')), ...Array(9).fill(p)])).toHaveLength(8);
  });
});

describe('shouldReplan', () => {
  const home = { lat: 1.3, lng: 103.8 };
  const north = (metres: number) => ({ lat: home.lat + metres / 111_195, lng: home.lng });

  it('searches when nothing has been searched from yet', () => {
    expect(shouldReplan(null, home)).toBe(true);
  });

  it('ignores GPS wobble but not a real move', () => {
    expect(shouldReplan(home, north(50))).toBe(false);
    expect(shouldReplan(home, north(400))).toBe(true);
  });
});

describe('boardAt', () => {
  const at = (name: string) => ({ code: '1', name, lat: 1, lng: 1, km: 0 });
  const leg = (mode: 'walk' | 'bus', ...names: string[]) => (
    { mode, service: '', towards: '', minutes: 1, km: 1, line: [], stops: names.map(at) }
  );
  const plan = (...legs: ReturnType<typeof leg>[]) => ({ minutes: 1, walkMinutes: 0, changes: 0, legs });
  it('names where the first ride starts, not where the walk does', () => {
    expect(boardAt(plan(leg('walk', 'Home', 'Exit B'), leg('bus', 'Exit B', 'Paya Lebar')))).toBe('Board at Exit B');
  });
  it('says nothing for a walk', () => expect(boardAt(plan(leg('walk', 'Home', 'Shop')))).toBeNull());
});
