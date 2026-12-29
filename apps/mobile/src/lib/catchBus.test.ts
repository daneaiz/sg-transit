import { busRoutes, ridePlan, type NextBus, type ServiceRow, type TripLeg } from '@transport/shared';
import { busToCatch, otherBus, rowFor, walkLeft } from './catchBus';

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const at = (minutes: number) => NOW + minutes * MINUTE;
const bus = (minutes: number): NextBus => ({ eta: new Date(at(minutes)).toISOString(), load: 'SEA', wheelchair: true, type: 'SD' });
const minutesOf = (b: NextBus | null) => b && (Date.parse(b.eta) - NOW) / MINUTE;

describe('walkLeft', () => {
  const walk = { minutes: 8, km: 0.5 } as TripLeg;
  it('goes down along the walk', () => {
    expect(walkLeft(walk, 0)).toBe(8 * MINUTE);
    expect(walkLeft(walk, 0.25)).toBe(4 * MINUTE);
    expect(walkLeft(walk, 0.6)).toBe(0);
  });
  it('is all of it when the walk has no length', () => expect(walkLeft({ ...walk, km: 0 }, 0)).toBe(8 * MINUTE));
});

describe('busToCatch', () => {
  const pick = (walk: number, shown: number | null, ...next: number[]) =>
    minutesOf(busToCatch(next.map(bus), NOW, walk * MINUTE, shown === null ? null : at(shown)));
  it('is the first one at the stop', () => expect(pick(0, null, 1, 9)).toBe(1));
  it('leaves out one that is gone', () => expect(pick(0, null, -3, 9)).toBe(9));
  it('is the first one after the walk', () => expect(pick(7, null, 2, 9, 20)).toBe(9));
  it('is one a little too early, for a quicker walk', () => {
    expect(pick(7, null, 6.5, 15)).toBe(6.5);
    expect(pick(7, null, 5.5, 15)).toBe(15);
  });
  it('goes back to an earlier one only when there is time', () => {
    expect(pick(7, 15, 6.5, 15)).toBe(15);
    expect(pick(7, 15, 7.5, 15)).toBe(7.5);
  });
  it('keeps the one shown as its time moves', () => expect(pick(7, 6.8, 6.4, 15)).toBe(6.4));
  it('is none when all come too early, or none is due', () => {
    expect(pick(9, null, 2, 5)).toBeNull();
    expect(pick(0, null)).toBeNull();
  });
});

describe('otherBus', () => {
  const other = (before: number, now: number, ...next: number[]) => otherBus(at(before), at(now), next.map(bus), NOW);
  it('is the same one when its time moves', () => {
    expect(other(9, 9.5, 9.5, 20)).toBe(false);
    expect(other(9, 12, 12, 20)).toBe(false);
  });
  it('is another one when the first has left', () => expect(other(0.2, 9, 9, 20)).toBe(true));
  it('is another one when the first can no longer be caught, or can again', () => {
    expect(other(5, 15, 5.2, 15)).toBe(true);
    expect(other(15, 6, 6, 15.2)).toBe(true);
  });
});

describe('rowFor', () => {
  const [there, back] = busRoutes['70'];
  const leg = ridePlan('70', there.stops[5])!.legs[0];
  const row = (service: string, destination?: string): ServiceRow => ({ service, destination, operator: '', operating: true, next: [] });
  it('is the one going the way of the leg', () => {
    const mine = row('70', there.stops.at(-1));
    expect(rowFor([row('43'), row('70', back.stops.at(-1)), mine], leg)).toBe(mine);
  });
  it('is any of that bus when none says where it goes', () => {
    const mine = row('70');
    expect(rowFor([row('43'), mine], leg)).toBe(mine);
    expect(rowFor([row('43')], leg)).toBeUndefined();
  });
});
