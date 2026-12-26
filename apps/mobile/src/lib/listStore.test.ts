import type { KeyValueStorage } from '../hooks/favouritesStore';
import { createListStore } from './listStore';

const isText = (x: unknown): x is string => typeof x === 'string';

function storage(raw: string | null) {
  let saved = raw;
  const s = { broken: false, getItem: jest.fn(async () => { if (s.broken) throw new Error('no'); return saved; }), setItem: jest.fn(async (_: string, v: string) => { saved = v; }) };
  return { s: s as typeof s & KeyValueStorage, saved: () => saved };
}

it('changes what was saved, even before it is read', async () => {
  const { s, saved } = storage('["a",1]');
  const store = createListStore(s, 'k', isText);
  expect(await store.update((l) => [...l, 'b'])).toBe(true);
  expect(store.get()).toEqual(['a', 'b']);
  expect(saved()).toBe('["a","b"]');
});

it('never writes over a list it could not read, and tries again', async () => {
  const { s, saved } = storage('["a"]');
  s.broken = true;
  const store = createListStore(s, 'k', isText);
  expect(await store.update(() => [])).toBe(false);
  expect(saved()).toBe('["a"]');
  s.broken = false;
  await store.update((l) => ['z', ...l]);
  expect(saved()).toBe('["z","a"]');
});

it('starts empty on a corrupt value, and does not write when nothing changed', async () => {
  const { s } = storage('{oops');
  const store = createListStore(s, 'k', isText);
  await store.update((l) => l);
  expect(store.get()).toEqual([]);
  expect(s.setItem).not.toHaveBeenCalled();
});
