import { emptyCollection, type Collection, type ServiceRow, type TripLogEntry } from '@transport/shared';
import { litStations, litStops, nextGoal, sideQuests, type NearStop } from './questHome';

const trip = (finished = true): TripLogEntry => ({ at: 0, to: '', legs: [], km: 1, points: 1, finished, noPoints: false });
const some = (over: Partial<Collection>): Collection => ({ ...emptyCollection(), badges: ['first'], ...over });

describe('nextGoal', () => {
  it('starts with a first trip', () => expect(nextGoal(emptyCollection()).title).toBe('Light up your first stops'));
  it('picks the badge that is closest', () => {
    const seen = Array.from({ length: 18 }, (_, i) => `bus:${i}`);
    expect(nextGoal(some({ seen, km: 5, trips: [trip()] }))).toEqual({
      title: 'Next badge: Explorer', detail: '7 more stops', progress: 18 / 25,
    });
    expect(nextGoal(some({ seen, trips: [trip(), trip(), trip(), trip()] })).detail).toBe('1 more trip');
  });
  it('skips earned badges, then turns to levels', () => {
    expect(nextGoal(some({ badges: ['first', 'explore', 'km50', 'regular', 'line'] })).title).toBe('Next badge: Bus and train');
    expect(nextGoal(some({ badges: ['first', 'explore', 'km50', 'regular', 'line', 'both'], points: 460 })))
      .toEqual({ title: 'Reach level 3', detail: '140 XP to go', progress: null });
  });
});

it('litStops keeps bus stops only', () => {
  expect([...litStops(some({ seen: ['bus:01012', 'mrt:Bugis'] }))]).toEqual(['01012']);
});

it('litStations places the stations collected', () => {
  const lit = litStations(some({ seen: ['bus:01012', 'mrt:Bugis', 'mrt:Nowhere'] }));
  expect(lit.map((s) => s.name)).toEqual(['Bugis']);
  expect(lit[0].lat).toBeCloseTo(1.3, 1);
});

describe('sideQuests', () => {
  const NOW = 1_000_000;
  const row = (service: string, ...mins: number[]): ServiceRow => ({
    service, operator: '', operating: true,
    next: mins.map((m) => ({ eta: new Date(NOW + m * 60_000).toISOString(), load: 'SEA', wheelchair: true, type: 'SD' })),
  });
  const stop = (code: string, km: number, ...rows: ServiceRow[]): NearStop => ({ code, name: code, km, rows });

  it('offers only services never ridden, soonest first, once each', () => {
    const near = [stop('A', 0, row('1', 9), row('2', 3), row('3', 1)), stop('B', 0, row('1', 5))];
    expect(sideQuests(near, ['bus:3'], NOW).map((b) => [b.stop, b.service, b.minutes])).toEqual([['A', '2', 3], ['B', '1', 5]]);
  });
  it('skips a bus that leaves before the rider can walk there', () => {
    expect(sideQuests([stop('A', 0.25, row('1', 2, 12))], [], NOW)[0].minutes).toBe(12);
  });
});
