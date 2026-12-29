import type { Sound, SoundGroup } from './sounds';

/** 1 is the softest. */
export type Loudness = 1 | 2 | 3 | 4 | 5;
export const LEVELS: Loudness[] = [1, 2, 3, 4, 5];
/** Leaves room to go louder. */
export const USUAL: Loudness = 4;

/** Of the most a sound can be, in steps that sound about even to the ear. */
const VOLUMES: Record<Loudness, number> = { 1: 0.15, 2: 0.3, 3: 0.5, 4: 0.77, 5: 1 };
export const volumeOf = (level: Loudness): number => VOLUMES[level];

/** Every sound by its group, as the Sounds screen lists them. `sample` plays as the group is turned on. */
export const SOUND_LIST: { group: SoundGroup; name: string; sample: Sound; sounds: { sound: Sound; name: string }[] }[] = [
  {
    group: 'rewards', name: 'Rewards', sample: 'sticker',
    sounds: [
      { sound: 'tear', name: 'Opening a pack' },
      { sound: 'sticker', name: 'New sticker' },
      { sound: 'xp', name: 'XP adding up' },
      { sound: 'level', name: 'Level up' },
      { sound: 'quest', name: 'Side quest done' },
    ],
  },
  {
    group: 'ride', name: 'Ride', sample: 'ready',
    sounds: [
      { sound: 'ready', name: 'Ready to board' },
      { sound: 'board', name: 'On board' },
      { sound: 'next', name: 'Your stop is next' },
      { sound: 'done', name: 'Trip done' },
    ],
  },
  {
    group: 'taps', name: 'Taps', sample: 'tap',
    sounds: [
      { sound: 'tap', name: 'Buttons' },
      { sound: 'tab', name: 'Tabs' },
      { sound: 'save', name: 'Saving' },
      { sound: 'pin', name: 'Map pin' },
    ],
  },
];

/** The level saved for each sound, and the usual one for any without. */
export function readLoudness(saved: unknown): Record<Sound, Loudness> {
  const from = (typeof saved === 'object' && saved !== null ? saved : {}) as Record<string, unknown>;
  return Object.fromEntries(
    SOUND_LIST.flatMap(({ sounds }) => sounds.map(({ sound }) => [sound, LEVELS.find((l) => l === from[sound]) ?? USUAL])),
  ) as Record<Sound, Loudness>;
}

/** Which groups are on, in a word or two for Settings. */
export function soundsSummary(on: Record<SoundGroup, boolean>): string {
  const names = SOUND_LIST.filter(({ group }) => on[group]).map(({ name }) => name);
  if (names.length === SOUND_LIST.length) return 'On';
  return names.length === 0 ? 'Off' : names.map((n, i) => (i ? n.toLowerCase() : n)).join(' and ');
}
