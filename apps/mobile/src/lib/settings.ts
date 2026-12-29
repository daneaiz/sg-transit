import type { KeyValueStorage } from '../hooks/favouritesStore';
import { readLoudness, type Loudness } from './loudness';
import type { SoundGroup } from './sounds';
import { NEW_TABS, type Tab } from './tabTips';

/** phone: light or dark, as the phone is. */
export type Look = 'phone' | 'light' | 'dark';
export type Settings = {
  look: Look; vibration: boolean;
  /** The groups of sounds that are on. */
  sounds: Record<SoundGroup, boolean>;
  /** How loud each group is, kept while it is off. */
  loudness: Record<SoundGroup, Loudness>;
  /** Keys of the goals taken off Home. Each comes back only as a different one. */
  hiddenGoals: string[];
  /** The welcome story has been seen, or was never needed. */
  welcomed: boolean;
  /** Tabs still to be opened for the first time, by someone who came in through the welcome. */
  unopened: Tab[];
};

const KEY = 'settings.v1';
const LOOKS: Look[] = ['phone', 'light', 'dark'];
const FIRST: Settings = {
  look: 'phone', vibration: true, sounds: { rewards: true, ride: true, taps: true }, loudness: readLoudness(null), hiddenGoals: [],
  welcomed: false, unopened: [],
};

const flag = (saved: unknown, first: boolean) => (typeof saved === 'boolean' ? saved : first);

/** What is saved, with anything missing or unknown left as it is on a new phone. */
function read(raw: string | null): Settings {
  try {
    const saved = JSON.parse(raw ?? 'null') as Partial<Settings> | null;
    return {
      look: LOOKS.find((l) => l === saved?.look) ?? FIRST.look,
      vibration: flag(saved?.vibration, FIRST.vibration),
      sounds: {
        rewards: flag(saved?.sounds?.rewards, FIRST.sounds.rewards),
        ride: flag(saved?.sounds?.ride, FIRST.sounds.ride),
        taps: flag(saved?.sounds?.taps, FIRST.sounds.taps),
      },
      loudness: readLoudness(saved?.loudness),
      hiddenGoals: Array.isArray(saved?.hiddenGoals) ? saved.hiddenGoals.map(String) : FIRST.hiddenGoals,
      welcomed: flag(saved?.welcomed, FIRST.welcomed),
      unopened: NEW_TABS.filter((t) => Array.isArray(saved?.unopened) && saved.unopened.includes(t)),
    };
  } catch {
    return FIRST;
  }
}

/** The rider's settings, kept on the phone. */
export function createSettingsStore(storage: KeyValueStorage) {
  let settings = FIRST;
  let ready = false;
  let changed: Partial<Settings> = {};
  let loading: Promise<void> | undefined;
  let writing: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  /** Always ends ready: settings that cannot be read must not keep the app from opening. */
  function load(): Promise<void> {
    loading ??= storage.getItem(KEY).catch(() => null).then((raw) => {
      // One changed while this was loading stands.
      settings = { ...read(raw), ...changed };
      ready = true;
      emit();
    });
    return loading;
  }

  return {
    load,
    get: () => settings,
    isReady: () => ready,
    async change(next: Partial<Settings>): Promise<void> {
      changed = { ...changed, ...next };
      settings = { ...settings, ...next };
      emit();
      await load();
      // One at a time, so the last change is the one kept.
      writing = writing.then(() => storage.setItem(KEY, JSON.stringify(settings))).catch(() => {
        // Kept until the app closes.
      });
      await writing;
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
