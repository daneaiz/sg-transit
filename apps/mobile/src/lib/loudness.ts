import { lightApp } from './flavour';
import type { Sound, SoundGroup } from './sounds';

/** 1 is the softest. */
export type Loudness = 1 | 2 | 3 | 4 | 5;
export const LEVELS: Loudness[] = [1, 2, 3, 4, 5];

/** Of the most a sound can be, in steps that sound about even to the ear. */
const VOLUMES: Record<Loudness, number> = { 1: 0.15, 2: 0.3, 3: 0.5, 4: 0.77, 5: 1 };
export const volumeOf = (level: Loudness): number => VOLUMES[level];

/** The groups as the Sounds screen lists them. `usual` is how loud each starts; `sample` plays as it is set. */
export const SOUND_LIST: { group: SoundGroup; name: string; about: string; usual: Loudness; sample: Sound }[] = [
  { group: 'rewards', name: 'Rewards', about: 'Stickers, XP and levels', usual: 2, sample: 'sticker' },
  { group: 'ride', name: 'Ride', about: 'Boarding, your stop is next, trip done', usual: 2, sample: 'ready' },
  // Heard all the time, so the softest.
  { group: 'taps', name: 'Taps', about: 'Buttons, tabs and saving', usual: 1, sample: 'tap' },
];

/** Those with sounds in this app: there is nothing to earn in the light one. */
export const SHOWN_SOUNDS = SOUND_LIST.filter(({ group }) => !lightApp || group !== 'rewards');

/** The level saved for each group, and its usual one for any without. */
export function readLoudness(saved: unknown): Record<SoundGroup, Loudness> {
  const from = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(
    SOUND_LIST.map(({ group, usual }) => [group, LEVELS.find((l) => l === from[group]) ?? usual]),
  ) as Record<SoundGroup, Loudness>;
}

/** Which groups are on, in a word or two for Settings. */
export function soundsSummary(on: Record<SoundGroup, boolean>): string {
  const names = SHOWN_SOUNDS.filter(({ group }) => on[group]).map(({ name }) => name);
  if (names.length === SHOWN_SOUNDS.length) return 'On';
  return names.length === 0 ? 'Off' : names.map((n, i) => (i ? n.toLowerCase() : n)).join(' and ');
}
