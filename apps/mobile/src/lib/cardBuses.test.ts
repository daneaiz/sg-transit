import type { ServiceRow } from '@transport/shared';
import { cardBuses, moreBuses } from './cardBuses';

const T0 = Date.parse('2026-12-30T10:00:00+08:00');
const row = (service: string, minutes: number[], operating = true): ServiceRow => ({
  service, operating, next: minutes.map((m) => ({ eta: new Date(T0 + m * 60_000).toISOString(), load: 'SEA', type: 'SD', wheelchair: true })),
}) as unknown as ServiceRow;
const none = () => false;

it('gives the soonest first, each with the one after it', () => {
  expect(cardBuses([row('80', [3, 18]), row('24', [0, 4]), row('28', [7])], none, T0)).toEqual([
    { index: 1, service: '24', next: 'Arr', then: '4 min' },
    { index: 0, service: '80', next: '3 min', then: '18 min' },
    { index: 2, service: '28', next: '7 min', then: null },
  ]);
});

it('puts pinned buses before sooner ones, and keeps to five', () => {
  const rows = [1, 2, 3, 4, 5, 6].map((m) => row(String(m), [m]));
  expect(cardBuses(rows, (r) => r.service === '6', T0).map((b) => b.service)).toEqual(['6', '1', '2', '3', '4']);
});

it('leaves out buses with no time', () => expect(cardBuses([row('1', []), row('2', [3], false)], none, T0)).toEqual([]));

describe('moreBuses', () => {
  const words = (rows: ServiceRow[], most: number) => moreBuses(rows, cardBuses(rows, none, T0, most));
  const rows = [row('80', [3]), row('24', [4]), row('28', []), row('43', [5], false)];

  it('counts those not shown, with a time or not', () => expect(words(rows, 1)).toBe('3 more buses'));
  it('says one in the singular', () => expect(words(rows.slice(0, 2), 1)).toBe('1 more bus'));
  it('counts a bus that goes two ways once', () => {
    expect(words([row('80', [3]), row('80', [9]), row('24', [12]), row('24', [15])], 1)).toBe('1 more bus');
  });
  it('says nothing when all are shown', () => expect(words(rows.slice(0, 2), 3)).toBeNull());
});
