import { BADGES, catchUp, emptyCollection, type Collection, type TripLogEntry } from '@transport/shared';
import { amount, badgeProgress, CHEERS, closest, earnedBadges, stickerCount, todo } from './badges';
import { STICKERS } from './stickers';

const trip = (over: Partial<TripLogEntry> = {}): TripLogEntry =>
  ({ at: 0, to: '', legs: [], km: 1, points: 1, finished: true, noPoints: false, ...over });
const some = (over: Partial<Collection>): Collection => catchUp({ ...emptyCollection(), ...over, totals: undefined });
const badge = (id: string) => BADGES.find((b) => b.id === id)!;

it('every level has a sticker and words of its own', () => {
  for (const b of BADGES) {
    expect([b.id, STICKERS[b.id].levels.length, CHEERS[b.id].length]).toEqual([b.id, b.levels.length, b.levels.length]);
    expect(amount(b, b.levels[0].at)).not.toMatch(/undefined|NaN/);
  }
});

describe('badgeProgress', () => {
  it('counts towards the next level', () => {
    expect(badgeProgress(badge('km50'), some({ km: 31.4 }))).toEqual({ share: 31.4 / 50, text: '31.4 km done, 18.6 to go' });
    expect(badgeProgress(badge('km50'), some({ km: 260 }))).toEqual({ share: 0.26, text: '260 km done, 740 to go' });
  });
  it('leaves out trips that earned nothing', () =>
    expect(badgeProgress(badge('regular'), some({ trips: [trip(), trip({ finished: false })] }))?.text).toBe('1 trip done, 4 to go'));
  it('gives the best of a badge won in one trip', () =>
    expect(badgeProgress(badge('haul'), some({ trips: [trip({ km: 12.4 }), trip()] }))).toEqual({ share: 0.62, text: 'Your best so far: 12.4 km' }));
  it('has no words for a single step, and is null once all is earned', () => {
    expect(badgeProgress(badge('fly'), some({}))).toEqual({ share: 0, text: null });
    expect(badgeProgress(badge('fly'), some({ badges: ['fly'] }))).toBeNull();
  });
});

it('todo reads on into "to earn"', () => {
  const at = Date.parse('2026-01-05T06:00:00+08:00');
  expect(todo(badge('early'), some({}))).toBe('Start a trip before 7\u00a0am');
  expect(todo(badge('early'), some({ trips: [trip({ at })] }))).toBe('9 more trips before 7\u00a0am');
  expect(todo(badge('both'), some({ trips: Array.from({ length: 9 }, () => trip({ legs: ['bus:1', 'mrt:EW'] })) }))).toBe('1 more trip by bus and MRT');
  expect(todo(badge('haul'), some({ trips: [trip({ km: 12 })] }))).toBe('Ride 20 km in one trip');
});

it('earnedBadges gives each badge once, at its highest level', () =>
  expect(earnedBadges(['km50', 'km50:2', 'fly']).map((e) => [e.badge.id, e.level])).toEqual([['km50', 2], ['fly', 1]]));

it('stickerCount counts each level as a sticker', () =>
  expect(stickerCount(some({ badges: ['km50', 'km50:2', 'fly'] }))).toEqual({ held: 3, all: 39 }));

describe('closest', () => {
  const ids = (c: Collection) => closest(c).badges.map((b) => b.badge.id);
  it('puts the nearest to done first, without badges won in one trip', () => {
    const c = some({ km: 31.4, trips: Array.from({ length: 4 }, () => trip({ km: 9.5 })), badges: ['first'] });
    expect(closest(c).started).toBe(true);
    expect(ids(c).slice(0, 2)).toEqual(['regular', 'km50']);
    expect(ids(c)).not.toContain('haul');
  });
  it('gives a new rider some to begin with', () => {
    expect(closest(some({})).started).toBe(false);
    expect(ids(some({}))).toEqual(['first', 'regular', 'explore']);
  });
  it('is empty once every badge is earned', () => {
    const badges = BADGES.flatMap((b) => b.levels.map((_, i) => (i === 0 ? b.id : `${b.id}:${i + 1}`)));
    expect(ids(some({ badges }))).toEqual([]);
  });
});
