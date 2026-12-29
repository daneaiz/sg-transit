import { findStop, stops, type PlaceResult } from '@transport/shared';
import type { KeyValueStorage } from '../hooks/favouritesStore';
import { stopAsPlace } from './search';
import { createRecentStore, savedNearest, savedToOffer, stopOf, tooClose, withRecent } from './recentPlaces';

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
  const store = createRecentStore(s, 'recent');
  expect(store.get()).toBeNull();
  await store.add(b);
  expect(store.get()).toEqual([b, a]);
  expect(JSON.parse(saved()!)).toEqual([b, a]);
  await store.clear();
  expect(saved()).toBe('[]');
});

it('starts empty when what was saved is unreadable or not places', async () => {
  for (const { s } of [storage('{oops'), storage(null, true), storage('[1,null,{"building":"X"}]')]) {
    const store = createRecentStore(s, 'recent');
    await store.load();
    expect(store.get()).toEqual([]);
  }
});

describe('what is saved, as destinations', () => {
  const stop = (code: string, lat: number) => ({ code, name: code, road: 'Rd', lat, lng: 103.8 });
  const stops = [stop('1', 1.3), stop('2', 1.31), stop('3', 1.32)];
  const names = (o: { name: string }[]) => o.map((x) => x.name.toUpperCase());

  it('lists the farthest first, places and stops alike', () => {
    const offers = savedToOffer([place('Mid', 1.315)], stops, { lat: 1.3005, lng: 103.8 }, []);
    expect(names(offers)).toEqual(['3', 'MID', '2', '1']);
    expect(offers[0].km).toBeCloseTo(2.17, 1);
  });

  it('marks only what is under 300 m away as too close', () => {
    const offers = savedToOffer([place('Here', 1.3026), place('There', 1.3028)], [stop('1', 1.3)], { lat: 1.3, lng: 103.8 }, []);
    expect(offers.map((o) => [o.name.toUpperCase(), o.close])).toEqual([['THERE', false], ['HERE', true], ['1', true]]);
  });

  it('leaves out what is listed as recent', () => {
    expect(names(savedToOffer([place('Mid', 1.315)], stops, null, [place('Mid', 1.315), place('x', 1.32)]))).toEqual(['1', '2']);
  });

  it('keeps the saved order, without distances, while the start is not known', () => {
    const offers = savedToOffer([place('Mid', 1.315)], stops, null, []);
    expect(names(offers)).toEqual(['MID', '1', '2', '3']);
    expect(offers.every((o) => o.km === null && !o.close)).toBe(true);
  });
});

describe('stops to look up again', () => {
  const [exitC, exitA, far] = ['70251', '70161', '70301'].map((code) => findStop(stops, code)!);

  it('finds the stop kept as a place', () => {
    expect(stopOf(stopAsPlace(exitC))).toBe(exitC);
    expect(stopOf(a)).toBeUndefined();
  });

  it('lists saved stops nearest first, without the recent ones', () => {
    expect(savedNearest([far, exitA, exitC], exitC, []).map((s) => s.stop)).toEqual([exitC, exitA, far]);
    expect(savedNearest([far, exitA, exitC], exitC, [stopAsPlace(exitC)]).map((s) => s.stop)).toEqual([exitA, far]);
    expect(savedNearest([far, exitA], null, [])).toEqual([{ stop: far, km: null }, { stop: exitA, km: null }]);
  });
});

it('calls two ends too close under 300 m apart, and never while one is unknown', () => {
  const here = { lat: 1.3, lng: 103.8 };
  expect(tooClose(here, { lat: 1.3026, lng: 103.8 })).toBe(true);
  expect(tooClose(here, { lat: 1.3028, lng: 103.8 })).toBe(false);
  expect(tooClose(null, here)).toBe(false);
  expect(tooClose(here, null)).toBe(false);
});
