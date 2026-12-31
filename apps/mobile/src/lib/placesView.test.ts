import { inOrder, minutesNote, placeId, waitsFrom } from './placesView';
import { STALE_MS } from './stopView';

const place = (name: string) => ({ kind: 'mall' as const, name });

describe('inOrder', () => {
  it('keeps rows where they were, with new ones last', () => {
    const order = ['b', 'a'].map((n) => placeId(place(n)));
    expect(inOrder(['new', 'a', 'b'].map(place), order).map((p) => p.name)).toEqual(['b', 'a', 'new']);
  });
  it('tells a mall from a station of the same name', () => expect(placeId(place('Bugis'))).not.toBe(placeId({ kind: 'station', name: 'Bugis' })));
});

it('counts waits from now, until the times are old', () => {
  expect(waitsFrom(1000, 500)).toBe(1000);
  expect(waitsFrom(500 + STALE_MS * 5, 500)).toBe(500 + STALE_MS);
});

it('says what the minutes stand for', () => {
  expect(minutesNote([{ minutes: null }, { minutes: 5 }], true)).toBe('Times include the wait for the next bus and the walk.');
  expect(minutesNote([{ minutes: null }], true)).toBe('No buses due right now.');
  expect(minutesNote([{ minutes: 5 }], false)).toBe('Times include the walk, but not the wait for the bus.');
});
