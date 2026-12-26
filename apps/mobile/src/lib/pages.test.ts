import { pageAt } from './pages';

it('changes page halfway across', () => {
  expect([0, 194, 196, 390, 1170].map((x) => pageAt(x, 390, 4))).toEqual([0, 0, 1, 1, 3]);
});

it('stays on the first and last page when pulled past them, and before the width is known', () => {
  expect(pageAt(-250, 390, 4)).toBe(0);
  expect(pageAt(1500, 390, 4)).toBe(3);
  expect(pageAt(100, 0, 4)).toBe(0);
});
