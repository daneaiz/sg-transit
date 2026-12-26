import { LINERS, picker, QUEST_LINERS } from './liners';

it('are short enough for the button', () => {
  for (const l of LINERS) expect([l, l.replace(/\s\P{ASCII}+$/u, '').length <= 22]).toEqual([l, true]);
});

it.each([['Where to?', LINERS], ['Start a trip quest', QUEST_LINERS]])('%s: all different', (_, lines) => {
  expect(new Set(lines).size).toBe(lines.length);
});

it('never picks the same one twice in a row, and can reach every other', () => {
  const lines = ['a', 'b', 'c', 'd'];
  for (const [i, first] of lines.entries()) {
    const reached = [0, 0.34, 0.9999].map((roll) => {
      const rolls = [(i + 0.5) / lines.length, roll];
      const pick = picker(lines, () => rolls.shift()!);
      expect(pick()).toBe(first);
      return pick();
    });
    expect(reached.sort()).toEqual(lines.filter((l) => l !== first));
  }
});
