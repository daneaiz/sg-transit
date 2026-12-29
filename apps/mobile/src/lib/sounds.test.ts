import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { readLoudness } from './loudness';
import { allowSounds, canPlay, play } from './sounds';

jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(async () => {}),
  createAudioPlayer: jest.fn(() => ({ seekTo: jest.fn(async () => {}), play: jest.fn() })),
}));

const usual = readLoudness(null);
const made = createAudioPlayer as jest.Mock;
const plays = () => made.mock.results.reduce((n, r) => n + r.value.play.mock.calls.length, 0);
const settle = () => new Promise((done) => setTimeout(done, 0));

it('is silent until told what the rider chose, then plays only the groups that are on', async () => {
  play('tap');
  await settle();
  expect(made).not.toHaveBeenCalled();

  allowSounds({ rewards: false, ride: true, taps: false }, usual);
  expect(made).toHaveBeenCalledTimes(4);
  expect(setAudioModeAsync).toHaveBeenCalledWith(expect.objectContaining({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }));
  play('tap');
  play('board');
  await settle();
  expect(plays()).toBe(1);
  expect([canPlay('done'), canPlay('xp')]).toEqual([true, false]);
});

it('loads a group once, and goes quiet when it is turned off again', async () => {
  allowSounds({ rewards: true, ride: true, taps: true }, usual);
  allowSounds({ rewards: true, ride: true, taps: true }, usual);
  expect(made).toHaveBeenCalledTimes(14);
  const before = plays();
  allowSounds({ rewards: true, ride: true, taps: false }, usual);
  play('tap');
  await settle();
  expect(plays()).toBe(before);
});

it('sets each group as loud as the rider chose, at once', () => {
  const on = { rewards: true, ride: true, taps: true };
  const count = (volume: number) => made.mock.results.filter((r) => r.value.volume === volume).length;
  allowSounds(on, { rewards: 2, ride: 2, taps: 1 });
  expect([count(0.3), count(0.15)]).toEqual([10, 4]);
  allowSounds(on, { rewards: 2, ride: 5, taps: 1 });
  expect([count(0.3), count(1), count(0.15)]).toEqual([6, 4, 4]);
});
