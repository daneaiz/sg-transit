import type { PlaceResult } from '@transport/shared';
import type { KeyValueStorage } from '../hooks/favouritesStore';
import { createRecentStore, savedToOffer, withRecent } from './recentPlaces';

const place = (building: string, lat = 1.3): PlaceResult => ({ building, address: `${building} RD`, postcode: '', lat, lng: 103.8 });
const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((n) => place(n));

function storage(raw: string | null, broken = false) {
  let saved = raw;
  const s: KeyValueStorage = {
    getItem: async () => { if (broken) throw new Error('read failed'); return saved; },
    setItem: async (_, v) => { saved = v; },
  };
  return { s, saved: () => saved };
}

it('keeps the last three, newest first, each once', () => {
  expect(withRecent([a, b, c], d)).toEqual([d, a, b]);
  expect(withRecent([a, b, c], { ...b })).toEqual([b, a, c]);
});

it('adds to what was saved, even before it is read, and clears it', async () => {
  const { s, saved } = storage(JSON.stringify([a]));
  const store = createRecentStore(s);
  expect(store.get()).toBeNull();
  await store.add(b);
  expect(store.get()).toEqual([b, a]);
  expect(JSON.parse(saved()!)).toEqual([b, a]);
  await store.clear();
  expect(saved()).toBe('[]');
});

it('starts empty when what was saved is unreadable or not places', async () => {
  for (const { s } of [storage('{oops'), storage(null, true), storage('[1,null,{"building":"X"}]')]) {
    const store = createRecentStore(s);
    await store.load();
    expect(store.get()).toEqual([]);
  }
});

it('leaves out the saved stop the rider is at, and any already listed', () => {
  const stop = (code: string, lat: number) => ({ code, name: code, road: 'Rd', lat, lng: 103.8 });
  const saved = [stop('1', 1.3), stop('2', 1.31), stop('3', 1.32)];
  expect(savedToOffer(saved, { lat: 1.3005, lng: 103.8 }, [place('x', 1.32)]).map((s) => s.code)).toEqual(['2']);
  expect(savedToOffer(saved, null, [])).toHaveLength(3);
});
