import { EMOJIS, FIRST_EMOJI, createEmojiStore } from './emoji';

function fakeStorage(saved: string | null, fails = 0) {
  const s = {
    saved,
    getItem: async () => {
      if (fails-- > 0) throw new Error('read failed');
      return s.saved;
    },
    setItem: async (_: string, v: string) => void (s.saved = v),
  };
  return s;
}

it('offers each emoji once', () => expect(new Set(EMOJIS.map((e) => e.emoji)).size).toBe(30));

describe('createEmojiStore', () => {
  it('starts on the first emoji, then on the one saved', async () => {
    const store = createEmojiStore(fakeStorage('🦊'));
    expect(store.get()).toBe(FIRST_EMOJI);
    await store.load();
    expect(store.get()).toBe('🦊');
  });
  it('ignores a saved value it does not offer', async () => {
    const store = createEmojiStore(fakeStorage('hello'));
    await store.load();
    expect(store.get()).toBe(FIRST_EMOJI);
  });
  it('gives the new smile to a rider who had picked the old one', async () => {
    const store = createEmojiStore(fakeStorage('🙂'));
    await store.load();
    expect(store.get()).toBe('😄');
  });
  it('keeps one chosen while loading, saves it and says so', async () => {
    const storage = fakeStorage('🦊');
    const store = createEmojiStore(storage);
    const heard = jest.fn();
    store.subscribe(heard);
    const loading = store.load();
    await store.choose('🦦');
    await loading;
    expect(store.get()).toBe('🦦');
    expect(storage.saved).toBe('🦦');
    expect(heard).toHaveBeenCalledTimes(1);
  });
  it('tries again after a failed read', async () => {
    const store = createEmojiStore(fakeStorage('🦊', 1));
    await store.load();
    expect(store.get()).toBe(FIRST_EMOJI);
    await store.load();
    expect(store.get()).toBe('🦊');
  });
});
