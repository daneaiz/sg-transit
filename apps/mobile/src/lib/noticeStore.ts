import type { MaintenanceNotice } from '@transport/shared';
import type { KeyValueStorage } from '../hooks/favouritesStore';

const KEY = 'hidden-notices';
/** Every banner asks for the notices; the server is asked this often at most. */
export const FRESH_MS = 5 * 60_000;

type State = { notices: MaintenanceNotice[]; hidden: string[] };

/** Planned maintenance, and which banners about it the rider has hidden. Shared by every banner. */
export function createNoticeStore(storage: KeyValueStorage, fetchNotices: () => Promise<MaintenanceNotice[]>) {
  let state: State = { notices: [], hidden: [] };
  let askedAt = -Infinity;
  let restoring: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: Partial<State>) => {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  };
  // Read before the first notice shows, so one hidden earlier does not flash up.
  const restore = () => (restoring ??= storage.getItem(KEY).then((saved) => {
    const ids: unknown = saved ? JSON.parse(saved) : [];
    if (Array.isArray(ids)) set({ hidden: [...new Set([...state.hidden, ...ids.map(String)])] });
  }).catch(() => {}));

  return {
    get: () => state,
    async load(now: number): Promise<void> {
      if (now - askedAt < FRESH_MS) return;
      askedAt = now;
      try {
        const [notices] = await Promise.all([fetchNotices(), restore()]);
        set({ notices });
      } catch {
        askedAt = -Infinity; // keep the last ones, and ask again next time
      }
    },
    async hide(id: string): Promise<void> {
      // Only the last few matter: older maintenance is over.
      const hidden = [...state.hidden.filter((h) => h !== id), id].slice(-10);
      set({ hidden });
      try {
        await storage.setItem(KEY, JSON.stringify(hidden));
      } catch {
        // Stays hidden until the app closes.
      }
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
