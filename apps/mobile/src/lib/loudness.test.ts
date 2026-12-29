import { LEVELS, readLoudness, SOUND_LIST, soundsSummary, USUAL, volumeOf } from './loudness';

it('gets louder with every level, up to all there is', () => {
  const volumes = LEVELS.map(volumeOf);
  expect(volumes).toEqual([...new Set(volumes)].sort((a, b) => a - b));
  expect(volumes[0]).toBeGreaterThan(0);
  expect(volumes[4]).toBe(1);
});

it('has a level for all 13 sounds, whatever was saved', () => {
  const usual = readLoudness(undefined);
  expect(Object.keys(usual)).toHaveLength(13);
  expect(new Set(Object.values(usual))).toEqual(new Set([USUAL]));
  expect(readLoudness({ tap: 1, xp: 9, board: '2', other: 3 })).toEqual({ ...usual, tap: 1 });
});

it('samples a group with one of its own', () => {
  for (const { sample, sounds } of SOUND_LIST) expect(sounds.map((s) => s.sound)).toContain(sample);
});

it('says which groups are on', () => {
  expect(soundsSummary({ rewards: true, ride: true, taps: true })).toBe('On');
  expect(soundsSummary({ rewards: true, ride: true, taps: false })).toBe('Rewards and ride');
  expect(soundsSummary({ rewards: false, ride: false, taps: true })).toBe('Taps');
  expect(soundsSummary({ rewards: false, ride: false, taps: false })).toBe('Off');
});
