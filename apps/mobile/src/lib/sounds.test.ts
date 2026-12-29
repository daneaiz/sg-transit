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
  expect(made).toHaveBeenCalledTimes(13);
  const before = plays();
  allowSounds({ rewards: true, ride: true, taps: false }, usual);
  play('tap');
  await settle();
  expect(plays()).toBe(before);
});

it('sets each sound as loud as the rider chose, at once', () => {
  const on = { rewards: true, ride: true, taps: true };
  const volumes = () => made.mock.results.map((r) => r.value.volume);
  allowSounds(on, usual);
  expect(new Set(volumes()).size).toBe(1);
  const before = volumes()[0];
  allowSounds(on, { ...usual, tap: 1 });
  expect(volumes().filter((v) => v !== before)).toEqual([0.15]);
});
