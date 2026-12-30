import { createFavouritesStore, type KeyValueStorage } from './favouritesStore';

function fakeStorage(initial?: string, failReads = 0) {
  const data = new Map<string, string>(initial ? [['favourites', initial]] : []);
  let fails = failReads;
  const s: KeyValueStorage & { data: Map<string, string> } = {
    data,
    getItem: async (k) => {
      if (fails-- > 0) throw new Error('read failed');
      return data.get(k) ?? null;
    },
    setItem: async (k, v) => void data.set(k, v),
  };
  return s;
}

describe('favouritesStore', () => {
  it('loads saved codes and appends on toggle', async () => {
    const s = fakeStorage('["01012"]');
    const store = createFavouritesStore(s);
    await store.toggle('83139');
    expect(store.getCodes()).toEqual(['01012', '83139']);
    expect(s.data.get('favourites')).toBe('["01012","83139"]');
  });

  it('add saves a new code and leaves a saved one alone, even before loading', async () => {
    const s = fakeStorage('["01012"]');
    const store = createFavouritesStore(s);
    await store.add('01012');
    expect(store.getCodes()).toEqual(['01012']);
    await store.add('83139');
    expect(s.data.get('favourites')).toBe('["01012","83139"]');
  });

  it('clear takes out every code, unless the list cannot be read', async () => {
    const s = fakeStorage('["01012"]', 1);
    const store = createFavouritesStore(s);
    expect(await store.clear()).toBe(false);
    expect(s.data.get('favourites')).toBe('["01012"]');
    expect(await store.clear()).toBe(true);
    expect(store.getCodes()).toEqual([]);
    expect(s.data.get('favourites')).toBe('[]');
  });

  it('does not overwrite saved favourites when the read fails, and retries later', async () => {
    const s = fakeStorage('["01012"]', 1);
    const store = createFavouritesStore(s);
    await store.toggle('83139'); // read fails: no write
    expect(s.data.get('favourites')).toBe('["01012"]');
    await store.toggle('83139'); // read retried and succeeds
    expect(s.data.get('favourites')).toBe('["01012","83139"]');
  });
});
