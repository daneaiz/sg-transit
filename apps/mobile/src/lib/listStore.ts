import type { KeyValueStorage } from '../hooks/favouritesStore';

/**
 * A list kept on the phone under `key`. Never writes until a read has succeeded, so what is saved is never lost to a
 * failed read, which is tried again on next access. Anything in the list that `isItem` does not know is dropped.
 */
export function createListStore<T>(storage: KeyValueStorage, key: string, isItem: (x: unknown) => x is T) {
  let items: T[] = [];
  let ready = false;
  let loading: Promise<boolean> | undefined;
  let writing: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const set = (next: T[]) => {
    items = next;
    listeners.forEach((l) => l());
  };

  function load(): Promise<boolean> {
    if (ready) return Promise.resolve(true);
    loading ??= storage.getItem(key).then(
      (raw) => {
        let saved: unknown;
        try {
          saved = JSON.parse(raw ?? '[]');
        } catch {
          // Corrupt: start empty.
        }
        ready = true;
        loading = undefined;
        set(Array.isArray(saved) ? saved.filter(isItem) : []);
        return true;
      },
      () => {
        loading = undefined;
        return false;
      },
    );
    return loading;
  }

  return {
    load,
    get: () => items,
    isReady: () => ready,
    /** Changes the list. False, with nothing changed, when it could not be read. */
    async update(change: (items: T[]) => T[]): Promise<boolean> {
      if (!(await load())) return false;
      const next = change(items);
      if (next === items) return true;
      set(next);
      // One at a time, so the last change is the one kept. A failed write is made up for by the next.
      writing = writing.then(() => storage.setItem(key, JSON.stringify(items))).catch(() => {});
      await writing;
      return true;
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}
