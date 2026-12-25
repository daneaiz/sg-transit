import { BADGES, emptyCollection, type Collection, type ServiceRow, type TripLogEntry } from '@transport/shared';
import { badgeNews, badgeProgress, earnedNews, litStations, litStops, nextGoal, shortCount, sideQuests, type NearStop, sideQuestNotes } from './questHome';

const trip = (finished = true): TripLogEntry => ({ at: 0, to: '', legs: [], km: 1, points: 1, finished, noPoints: false });
const some = (over: Partial<Collection>): Collection => ({ ...emptyCollection(), badges: ['first'], ...over });

describe('nextGoal', () => {
  it('starts with a first trip', () =>
    expect(nextGoal(emptyCollection())).toEqual({ lead: 'Finish a trip to earn the', name: 'First trip', rest: 'badge' }));
  it('picks the badge that is closest', () => {
    const seen = Array.from({ length: 18 }, (_, i) => `bus:${i}`);
    expect(nextGoal(some({ seen, km: 5, trips: [trip()] }))).toEqual({ lead: '7 more stops to earn the', name: 'Explorer', rest: 'badge' });
    expect(nextGoal(some({ seen, trips: [trip(), trip(), trip(), trip()] })))
      .toEqual({ lead: '1 more trip to earn the', name: 'Regular', rest: 'badge' });
  });
  it('skips earned badges, then turns to levels', () => {
    expect(nextGoal(some({ badges: ['first', 'explore', 'km50', 'regular', 'line'] })).name).toBe('Bus and train');
    expect(nextGoal(some({ badges: ['first', 'explore', 'km50', 'regular', 'line', 'both'], points: 460 })))
      .toEqual({ lead: '140 XP more to reach', name: 'Level 3' });
  });
});

describe('badgeNews', () => {
  it('names one badge and what earned it', () =>
    expect(badgeNews(['regular'])).toEqual({ title: 'Regular badge earned', text: 'You finished 5 trips.' }));
  it('lists several', () =>
    expect(badgeNews(['line', 'first'])).toEqual({ title: '2 badges earned', text: 'First trip, Line rider' }));
  it('has words of its own for every badge', () => {
    for (const b of BADGES) expect(badgeNews([b.id])!.text).toMatch(/^You /);
  });
  it('says nothing without one', () => expect(badgeNews([])).toBeNull());
});

describe('earnedNews', () => {
  it('says how far the next level is', () =>
    expect(earnedNews({ badges: [], level: 5 }, 1215)).toEqual({ title: 'Level 5 reached', text: '285 XP to level 6.' }));
  it('puts badges below a new level', () => {
    expect(earnedNews({ badges: ['regular'], level: 5 }, 1215)).toEqual({ title: 'Level 5 reached', text: 'Regular badge earned' });
    expect(earnedNews({ badges: ['line', 'first'], level: 2 }, 310)?.text).toBe('2 badges earned');
  });
  it('is the badge message without a new level', () =>
    expect(earnedNews({ badges: ['regular'] }, 90)).toEqual(badgeNews(['regular'])));
  it('says nothing without either', () => expect(earnedNews({ badges: [] }, 90)).toBeNull());
});

describe('badgeProgress', () => {
  it('counts towards a badge', () =>
    expect(badgeProgress('km50', some({ km: 31.4 }))).toEqual({ share: 31.4 / 50, text: '31.4 km done, 18.6 km to go' }));
  it('leaves out trips that earned nothing', () =>
    expect(badgeProgress('regular', some({ trips: [trip(), trip(false)] }))?.text).toBe('1 done, 4 to go'));
  it('has none for a badge earned in one step', () => expect(badgeProgress('line', some({}))).toBeNull());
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

it('shortCount shortens thousands without rounding up', () =>
  expect([0, 999, 1000, 1999, 5212].map(shortCount)).toEqual(['0', '999', '1K', '1.9K', '5.2K']));

describe('sideQuestNotes', () => {
  const base = { count: 0, looking: false, located: true, unavailable: false };
  it('tells no new buses from not knowing', () => {
    expect(sideQuestNotes(base).side).toBe('None nearby');
    expect(sideQuestNotes({ ...base, unavailable: true })).toEqual({
      side: "Can't check buses right now", empty: "Can't check buses right now. Try again in a few minutes.",
    });
  });
  it('counts, looks and asks for location as before', () => {
    expect(sideQuestNotes({ ...base, count: 8 }).side).toBe('8 nearby');
    expect(sideQuestNotes({ ...base, looking: true, located: false }).side).toBe('Looking…');
    expect(sideQuestNotes({ ...base, located: false }).side).toBe('Needs location');
  });
});
