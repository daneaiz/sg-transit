import type { KeyValueStorage } from '../hooks/favouritesStore';

/** phone: light or dark, as the phone is. */
export type Look = 'phone' | 'light' | 'dark';
export type Settings = {
  look: Look; vibration: boolean;
  /** Keys of the goals taken off Home. Each comes back only as a different one. */
  hiddenGoals: string[];
};

const KEY = 'settings.v1';
const LOOKS: Look[] = ['phone', 'light', 'dark'];
const FIRST: Settings = { look: 'phone', vibration: true, hiddenGoals: [] };

/** What is saved, with anything missing or unknown left as it is on a new phone. */
function read(raw: string | null): Settings {
  try {
    const saved = JSON.parse(raw ?? 'null') as Partial<Settings> | null;
    return {
      look: LOOKS.find((l) => l === saved?.look) ?? FIRST.look,
      vibration: typeof saved?.vibration === 'boolean' ? saved.vibration : FIRST.vibration,
      hiddenGoals: Array.isArray(saved?.hiddenGoals) ? saved.hiddenGoals.map(String) : FIRST.hiddenGoals,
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
