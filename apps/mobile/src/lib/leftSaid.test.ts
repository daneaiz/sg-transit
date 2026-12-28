import { leftSaid } from './leftSaid';

it('says about how long ago a bus left', () => {
  const at = 1_000_000;
  expect(leftSaid(at, at - 5_000)).toBe('Left just now');
  expect(leftSaid(at, at + 20_000)).toBe('Left just now');
  expect(leftSaid(at, at + 60_000)).toBe('Left ~1 min ago');
  expect(leftSaid(at, at + 290_000)).toBe('Left ~5 mins ago');
});
