import { BADGES, badgeKey, catchUp, emptyCollection, type Collection, type ServiceRow, type TripLogEntry } from '@transport/shared';
import { levelNews, litStations, litStops, nextGoal, shortCount, sideQuests, type NearStop, sideQuestNotes } from './questHome';

const trip = (finished = true): TripLogEntry => ({ at: 0, to: '', legs: [], km: 1, points: 1, finished, noPoints: false });
const some = (over: Partial<Collection>): Collection =>
  catchUp({ ...emptyCollection(), badges: ['first'], ...over, totals: undefined });

describe('nextGoal', () => {
  it('starts with a first trip', () =>
    expect(nextGoal(emptyCollection())).toEqual({ key: 'first:1', lead: 'Finish a trip to earn the', name: 'First trip', rest: 'sticker' }));
  it('picks the badge that is closest', () => {
    const seen = Array.from({ length: 18 }, (_, i) => `bus:${i}`);
    expect(nextGoal(some({ seen, km: 5, trips: [trip()] }))).toEqual({ key: 'explore:1', lead: '7 more stops to earn the', name: 'Explorer', rest: 'sticker' });
    expect(nextGoal(some({ seen, trips: [trip(), trip(), trip(), trip()] })))
      .toEqual({ key: 'regular:1', lead: '1 more trip to earn the', name: 'Regular', rest: 'sticker' });
  });
  it('names the level once a badge has been earned', () => {
    const seen = Array.from({ length: 90 }, (_, i) => `bus:${i}`);
    expect(nextGoal(some({ seen }))).toEqual({ key: 'explore:2', lead: '10 more stops to reach', name: 'Explorer', rest: 'level 2' });
  });
  it('turns to XP levels once every badge is earned', () => {
    const badges = BADGES.flatMap((b) => b.levels.map((_, i) => badgeKey(b.id, i + 1)));
    expect(nextGoal(some({ badges, points: 460 }))).toEqual({ key: 'xp:3', lead: '140 XP more to reach', name: 'Level 3' });
  });
});

it('levelNews says how far the next level is', () =>
  expect(levelNews(5, 1215)).toEqual({ title: 'Level 5 reached 🥳', text: '285 XP to level 6!' }));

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

it('shortCount shortens thousands without rounding up', () =>
  expect([0, 999, 1000, 1999, 5212].map(shortCount)).toEqual(['0', '999', '1K', '1.9K', '5.2K']));

describe('sideQuestNotes', () => {
  const base = { count: 0, looking: false, located: true, unavailable: false };
  it('tells no new buses from not knowing', () => {
    expect(sideQuestNotes(base).side).toBe('None nearby');
    expect(sideQuestNotes({ ...base, unavailable: true })).toEqual({
      side: "Can't check buses right now", empty: "Can't check buses right now. It's not you, it's us. Try again in a few minutes.",
    });
  });
  it('counts, looks and asks for location as before', () => {
    expect(sideQuestNotes({ ...base, count: 8 }).side).toBe('8 nearby');
    expect(sideQuestNotes({ ...base, looking: true, located: false }).side).toBe('Looking');
    expect(sideQuestNotes({ ...base, located: false }).side).toBe('Needs location');
  });
});
