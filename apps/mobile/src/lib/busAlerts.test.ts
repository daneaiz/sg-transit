import type { NextBus } from '@transport/shared';
import { alertKey, isBusAlert, isOver, keptUp, walkTo, type BusAlert } from './busAlerts';

const T = Date.parse('2026-12-29T10:00:00+08:00');
const MIN = 60_000;
const alert: BusAlert = { id: 'wrun_1', stop: '70251', service: '70', eta: T + 16 * MIN, walk: 8 };
const at = (...mins: number[]) => mins.map((m) => ({ eta: new Date(T + m * MIN).toISOString() }) as NextBus);

it('tells the two ways of a bus apart', () => {
  expect(alertKey(alert)).not.toBe(alertKey({ ...alert, to: '55509' }));
});

it('knows one from the phone', () => {
  expect(isBusAlert(alert)).toBe(true);
  expect([null, 'x', { ...alert, eta: '5' }, { ...alert, id: undefined }, { ...alert, to: 5 }].map(isBusAlert)).toEqual([false, false, false, false, false]);
});

it('is over once the rider has been told', () => {
  expect(isOver(alert, T + 13.9 * MIN)).toBe(false);
  expect(isOver(alert, T + 14.6 * MIN)).toBe(true);
});

describe('keptUp', () => {
  it('follows its bus as it runs late', () => expect(keptUp(alert, at(5, 18, 27)).eta).toBe(T + 18 * MIN));
  it('stays the same for a small change, another bus or none', () => {
    expect(keptUp(alert, at(16.2))).toBe(alert);
    expect(keptUp(alert, at(27))).toBe(alert);
    expect(keptUp(alert, [])).toBe(alert);
  });
});

describe('walkTo', () => {
  const stop = { lat: 1.325, lng: 103.89 };
  it('is 0 at the stop, too far off, and when the phone does not know', () => {
    expect(walkTo({ lat: 1.3255, lng: 103.89 }, stop)).toBe(0);
    expect(walkTo({ lat: 1.4, lng: 103.8 }, stop)).toBe(0);
    expect(walkTo(null, stop)).toBe(0);
  });
  it('goes by the footpaths when they are known', () => {
    const me = { lat: 1.3295, lng: 103.89 };
    expect(walkTo(me, stop)).toBe(10);
    expect(walkTo(me, stop, 0.8)).toBe(12);
  });
});
