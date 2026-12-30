import { favouritesReducer } from './favourites';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

/** A saved list of codes, kept under `key`. Never writes until a read has succeeded; a failed read is retried on next access. */
export function createFavouritesStore(storage: KeyValueStorage, key = 'favourites') {
  let codes: string[] = [];
  let ready = false;
  let loading: Promise<boolean> | undefined;
  const listeners = new Set<(codes: string[]) => void>();
  const emit = () => listeners.forEach((l) => l(codes));

  function load(): Promise<boolean> {
    if (ready) return Promise.resolve(true);
    loading ??= storage.getItem(key).then(
      (raw) => {
        try {
          const parsed: unknown = raw ? JSON.parse(raw) : [];
          if (Array.isArray(parsed)) codes = parsed.filter((c): c is string => typeof c === 'string');
        } catch {
          // corrupt value: start empty (a successful read, so writing is safe)
        }
        ready = true;
        loading = undefined;
        emit();
        return true;
      },
      () => {
        loading = undefined; // allow retry
        return false;
      },
    );
    return loading;
  }

  async function toggle(code: string): Promise<void> {
    if (!(await load())) return; // storage unreadable: do not overwrite saved list
    codes = favouritesReducer(codes, code);
    emit();
    try {
      await storage.setItem(key, JSON.stringify(codes));
    } catch {
      // keep in-memory state; next toggle retries the write
    }
  }

  /** Saves a code; one already saved stays. Checked after loading, so it can never remove one. */
  async function add(code: string): Promise<void> {
    if ((await load()) && !codes.includes(code)) await toggle(code);
  }

  /** Takes out every code. False when the list could not be read. */
  async function clear(): Promise<boolean> {
    if (!(await load())) return false;
    codes = [];
    emit();
    await storage.setItem(key, '[]').catch(() => {});
    return true;
  }

  return {
    add,
    clear,
    getCodes: () => codes,
    load,
    toggle,
    subscribe(l: (codes: string[]) => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
