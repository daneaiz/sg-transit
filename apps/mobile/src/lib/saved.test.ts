import { savedEntries } from './saved';

const mk = (code: string) => ({ code, name: `Stop ${code}`, road: 'Rd', lat: 1, lng: 1 });
const stops = [mk('01012'), mk('83139'), mk('22009')];

describe('savedEntries', () => {
  it('keeps saved order, not stops.json order', () =>
    expect(savedEntries(['22009', '01012'], stops).map((e) => e.code)).toEqual(['22009', '01012']));
  it('keeps leading zeros and matches as strings', () =>
    expect(savedEntries(['01012'], stops)).toEqual([{ code: '01012', stop: stops[0] }]));
  it('keeps removed stops with stop undefined', () => {
    const r = savedEntries(['83139', '99999'], stops);
    expect(r[1]).toEqual({ code: '99999', stop: undefined });
    expect(r[1].stop).toBeUndefined();
  });
  it('returns empty for no codes', () => expect(savedEntries([], stops)).toEqual([]));
});
