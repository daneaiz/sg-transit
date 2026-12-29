import { LEVELS, readLoudness, soundsSummary, volumeOf } from './loudness';

it('gets louder with every level, up to all there is', () => {
  const volumes = LEVELS.map(volumeOf);
  expect(volumes).toEqual([...new Set(volumes)].sort((a, b) => a - b));
  expect(volumes[0]).toBeGreaterThan(0);
  expect(volumes[4]).toBe(1);
});

it('starts rewards and the ride at 2 and taps at 1, whatever else was saved', () => {
  const usual = { rewards: 2, ride: 2, taps: 1 };
  expect(readLoudness(undefined)).toEqual(usual);
  expect(readLoudness({ taps: 5, ride: 9, rewards: '3' })).toEqual({ ...usual, taps: 5 });
  // As kept when each sound had a level of its own.
  expect(readLoudness({ tap: 4, xp: 4, ready: 4 })).toEqual(usual);
});

it('says which groups are on', () => {
  expect(soundsSummary({ rewards: true, ride: true, taps: true })).toBe('On');
  expect(soundsSummary({ rewards: true, ride: true, taps: false })).toBe('Rewards and ride');
  expect(soundsSummary({ rewards: false, ride: false, taps: true })).toBe('Taps');
  expect(soundsSummary({ rewards: false, ride: false, taps: false })).toBe('Off');
});
