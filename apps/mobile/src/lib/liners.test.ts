import { LINERS, nextLiner } from './liners';

it('are short enough for the button, and all different', () => {
  for (const l of LINERS) expect([l, l.replace(/\s\P{ASCII}+$/u, '').length <= 22]).toEqual([l, true]);
  expect(new Set(LINERS).size).toBe(LINERS.length);
});

it('never says the same one twice in a row, and can reach every other', () => {
  const n = LINERS.length;
  for (let last = 0; last < n; last++) {
    const reached = new Set(Array.from({ length: n - 1 }, (_, i) => nextLiner(last, (i + 0.5) / (n - 1))));
    expect(reached.size).toBe(n - 1);
    expect(reached.has(last)).toBe(false);
  }
  expect(nextLiner(null, 0)).toBe(0);
  expect(nextLiner(null, 0.9999)).toBe(n - 1);
});
