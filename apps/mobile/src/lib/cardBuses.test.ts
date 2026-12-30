import type { ServiceRow } from '@transport/shared';
import { cardBuses } from './cardBuses';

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
