import { COUNT_MS, countAt } from './countUp';

describe('countAt', () => {
  it('goes from 0 to the total, and stays there', () => {
    expect(countAt(295, 0)).toBe(0);
    expect(countAt(295, COUNT_MS)).toBe(295);
    expect(countAt(295, COUNT_MS * 3)).toBe(295);
  });
  it('never goes down', () => {
    const shown = Array.from({ length: 61 }, (_, i) => countAt(65, i * 20));
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
  });
  it('ignores a clock that starts early', () => expect(countAt(295, -16)).toBe(0));
});
