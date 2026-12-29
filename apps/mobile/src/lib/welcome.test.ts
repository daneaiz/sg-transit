import { emptyCollection } from '@transport/shared';
import { RIDE, artScale, needsWelcome, pieces } from './welcome';

describe('needsWelcome', () => {
  const fresh = emptyCollection();
  it('is for someone new', () => expect(needsWelcome(false, fresh)).toBe(true));
  it('comes once', () => expect(needsWelcome(true, fresh)).toBe(false));
  it('leaves out riders from before there was one', () => {
    expect(needsWelcome(false, { ...fresh, points: 10 })).toBe(false);
    expect(needsWelcome(false, { ...fresh, seen: ['bus:01012'] })).toBe(false);
  });
});

it('cuts a line into pieces that share out the way', () => {
  const [a, b] = pieces([[0, 0], [30, 0], [30, 10]]);
  expect(a).toEqual({ x: 0, y: 0, length: 30, turn: 0, from: 0, to: 0.75 });
  expect(b).toMatchObject({ length: 10, turn: Math.PI / 2, from: 0.75, to: 1 });
});

it('has twelve stops in order, from one end of the line to the other', () => {
  const at = RIDE.stops.map((s) => s.at);
  expect(at).toHaveLength(12);
  expect([at[0], at[11]]).toEqual([0, 1]);
  expect([...at].sort((a, b) => a - b)).toEqual(at);
});

it('draws at full size on a usual phone, and smaller on a small one', () => {
  expect(artScale(390, 541, 47).art).toBe(1);
  expect(artScale(375, 377, 20).art).toBeCloseTo(0.697, 2);
  expect(artScale(375, 377, 20).island).toBeCloseTo(0.823, 2);
});
