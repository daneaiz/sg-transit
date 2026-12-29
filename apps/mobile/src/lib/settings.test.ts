import { createSettingsStore } from './settings';

const KEY = 'settings.v1';

function fakeStorage(saved: string | null = null) {
  const data = new Map<string, string>(saved === null ? [] : [[KEY, saved]]);
  return { data, getItem: async (k: string) => data.get(k) ?? null, setItem: async (k: string, v: string) => void data.set(k, v) };
}

it('starts as the phone is, with vibration on', async () => {
  const store = createSettingsStore(fakeStorage());
  expect(store.isReady()).toBe(false);
  await store.load();
  expect(store.isReady()).toBe(true);
  expect(store.get()).toEqual({ look: 'phone', vibration: true, hiddenGoals: [] });
});

it('keeps a change for next time, leaving the other setting alone', async () => {
  const s = fakeStorage(JSON.stringify({ look: 'dark', vibration: true }));
  await createSettingsStore(s).change({ vibration: false });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get()).toEqual({ look: 'dark', vibration: false, hiddenGoals: [] });
});

it('remembers the goals taken off Home', async () => {
  const s = fakeStorage();
  await createSettingsStore(s).change({ hiddenGoals: ['regular:1'] });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get().hiddenGoals).toEqual(['regular:1']);
});

it('uses what it can of a damaged save', async () => {
  for (const [raw, look, vibration] of [['{oops', 'phone', true], ['{"look":"pink","vibration":false}', 'phone', false], ['3', 'phone', true]] as const) {
    const store = createSettingsStore(fakeStorage(raw));
    await store.load();
    expect(store.get()).toEqual({ look, vibration, hiddenGoals: [] });
  }
});

it('is ready, and still changes, when the phone cannot read or save', async () => {
  const no = async () => Promise.reject(new Error('no'));
  const store = createSettingsStore({ getItem: no, setItem: no });
  await store.load();
  expect(store.isReady()).toBe(true);
  await store.change({ look: 'light' });
  expect(store.get().look).toBe('light');
});
