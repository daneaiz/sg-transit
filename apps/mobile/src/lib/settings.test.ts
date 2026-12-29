import { readLoudness } from './loudness';
import { createSettingsStore } from './settings';

const KEY = 'settings.v1';
const sounds = { rewards: true, ride: true, taps: true };
const loudness = readLoudness(null);

function fakeStorage(saved: string | null = null) {
  const data = new Map<string, string>(saved === null ? [] : [[KEY, saved]]);
  return { data, getItem: async (k: string) => data.get(k) ?? null, setItem: async (k: string, v: string) => void data.set(k, v) };
}

it('starts as the phone is, with vibration on', async () => {
  const store = createSettingsStore(fakeStorage());
  expect(store.isReady()).toBe(false);
  await store.load();
  expect(store.isReady()).toBe(true);
  expect(store.get()).toEqual({ look: 'phone', vibration: true, sounds, loudness, hiddenGoals: [], welcomed: false, unopened: [] });
});

it('keeps a change for next time, leaving the other setting alone', async () => {
  const s = fakeStorage(JSON.stringify({ look: 'dark', vibration: true }));
  await createSettingsStore(s).change({ vibration: false });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get()).toEqual({ look: 'dark', vibration: false, sounds, loudness, hiddenGoals: [], welcomed: false, unopened: [] });
});

it('keeps which sounds are on, and turns on any it has no word of', async () => {
  const s = fakeStorage('{"sounds":{"taps":false,"ride":"loud"}}');
  const store = createSettingsStore(s);
  await store.load();
  expect(store.get().sounds).toEqual({ ...sounds, taps: false });
  await store.change({ sounds: { ...sounds, rewards: false } });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get().sounds).toEqual({ ...sounds, rewards: false });
});

it('keeps how loud each group is', async () => {
  const s = fakeStorage();
  await createSettingsStore(s).change({ loudness: { ...loudness, taps: 5 } });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get().loudness).toEqual({ ...loudness, taps: 5 });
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
    expect(store.get()).toEqual({ look, vibration, sounds, loudness, hiddenGoals: [], welcomed: false, unopened: [] });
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

it('remembers that the welcome was seen', async () => {
  const s = fakeStorage('{"welcomed":"yes"}');
  const store = createSettingsStore(s);
  await store.load();
  expect(store.get().welcomed).toBe(false);
  await store.change({ welcomed: true });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get().welcomed).toBe(true);
});

it('remembers which tabs are still to be opened, and only real ones', async () => {
  const s = fakeStorage();
  await createSettingsStore(s).change({ unopened: ['saved', 'me'] });
  const next = createSettingsStore(s);
  await next.load();
  expect(next.get().unopened).toEqual(['saved', 'me']);
  const odd = createSettingsStore(fakeStorage('{"unopened":["me","quest","shop"]}'));
  await odd.load();
  expect(odd.get().unopened).toEqual(['me']);
});
