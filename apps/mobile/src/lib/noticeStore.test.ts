import { FRESH_MS, createNoticeStore } from './noticeStore';

const notice = { from: '2027-01-10T00:00:00+08:00', until: '2027-01-10T05:00:00+08:00' };
const memory = (saved: Record<string, string> = {}) => ({
  saved,
  getItem: async (k: string) => saved[k] ?? null,
  setItem: async (k: string, v: string) => void (saved[k] = v),
});

describe('notice store', () => {
  it('asks the server once for many banners, and again later', async () => {
    const ask = jest.fn(async () => [notice]);
    const store = createNoticeStore(memory(), ask);
    await Promise.all([store.load(0), store.load(10)]);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(store.get().notices).toEqual([notice]);
    await store.load(FRESH_MS);
    expect(ask).toHaveBeenCalledTimes(2);
  });
  it('keeps the last notices when the server cannot be reached, and asks again', async () => {
    const ask = jest.fn(async () => [notice]);
    const store = createNoticeStore(memory(), ask);
    await store.load(0);
    ask.mockRejectedValueOnce(new Error('offline'));
    await store.load(FRESH_MS);
    expect(store.get().notices).toEqual([notice]);
    await store.load(FRESH_MS + 1);
    expect(ask).toHaveBeenCalledTimes(3);
  });
  it('remembers what was hidden after the app closes', async () => {
    const storage = memory();
    await createNoticeStore(storage, async () => []).hide('a|on');
    const again = createNoticeStore(storage, async () => [notice]);
    await again.load(0);
    expect(again.get().hidden).toEqual(['a|on']);
  });
  it('works with nothing readable saved', async () => {
    const store = createNoticeStore(memory({ 'hidden-notices': '{' }), async () => [notice]);
    await store.load(0);
    expect(store.get()).toEqual({ notices: [notice], hidden: [] });
  });
});
