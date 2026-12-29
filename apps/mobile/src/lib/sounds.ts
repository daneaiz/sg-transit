import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState } from 'react-native';
import { volumeOf, type Loudness } from './loudness';

/* eslint-disable @typescript-eslint/no-require-imports */
/** Made by scripts/build-sounds.mjs. */
const SOUNDS = {
  rewards: {
    tear: require('../../assets/sounds/tear.wav'),
    sticker: require('../../assets/sounds/sticker.wav'),
    xp: require('../../assets/sounds/xp.wav'),
    level: require('../../assets/sounds/level.wav'),
    quest: require('../../assets/sounds/quest.wav'),
    stops: require('../../assets/sounds/stops.wav'),
  },
  ride: {
    ready: require('../../assets/sounds/ready.wav'),
    board: require('../../assets/sounds/board.wav'),
    next: require('../../assets/sounds/next.wav'),
    done: require('../../assets/sounds/done.wav'),
  },
  taps: {
    tap: require('../../assets/sounds/tap.wav'),
    tab: require('../../assets/sounds/tab.wav'),
    save: require('../../assets/sounds/save.wav'),
    pin: require('../../assets/sounds/pin.wav'),
  },
};
/* eslint-enable @typescript-eslint/no-require-imports */

export type SoundGroup = keyof typeof SOUNDS;
export type Sound = { [G in SoundGroup]: keyof (typeof SOUNDS)[G] }[SoundGroup];

const GROUPS = Object.keys(SOUNDS) as SoundGroup[];
const groupOf = (sound: Sound) => GROUPS.find((g) => sound in SOUNDS[g])!;

let allowed: Record<SoundGroup, boolean> = { rewards: false, ride: false, taps: false };
const players = new Map<string, AudioPlayer>();
let set = false;

/**
 * Which groups may be heard, and how loud each is. Those are loaded at once, so that the first of each is not late. None is until this is
 * first called, with what the rider chose.
 */
export function allowSounds(groups: Record<SoundGroup, boolean>, loudness: Record<SoundGroup, Loudness>): void {
  allowed = groups;
  if (!set && GROUPS.some((g) => groups[g])) {
    set = true;
    // Silent when the phone is, and over the rider's own music without stopping it.
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  }
  for (const g of GROUPS) {
    if (!groups[g]) continue;
    for (const [name, file] of Object.entries(SOUNDS[g])) {
      try {
        const player = players.get(name) ?? createAudioPlayer(file);
        players.set(name, player);
        player.volume = volumeOf(loudness[g]);
      } catch {
        // Sound is a nicety: a phone that refuses carries on without.
      }
    }
  }
}

/** Whether this one would be heard, for what waits its turn after it. */
export const canPlay = (sound: Sound): boolean => allowed[groupOf(sound)];

/** Plays a sound from its start, unless its group is off or the app is not on screen. */
export function play(sound: Sound): void {
  const player = players.get(sound);
  if (!player || !canPlay(sound) || AppState.currentState === 'background') return;
  // Exactly the start: left to itself the player may settle for a place nearby.
  void player.seekTo(0, 0, 0).then(() => player.play()).catch(() => {});
}

/** Cuts a sound short, for one that goes on while what it is about may be left. */
export function hush(sound: Sound): void {
  try {
    players.get(sound)?.pause();
  } catch {
    // Not playing.
  }
}
