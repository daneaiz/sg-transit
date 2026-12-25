import { burst, STEPS } from './confetti';

describe('burst', () => {
  const pieces = burst(36, 360, ['red', 'blue'], () => 0.5);

  it('starts every piece within the card', () => {
    for (const p of pieces) {
      expect(Math.abs(p.x[0])).toBeLessThan(180);
      expect(p.y[0]).toBeCloseTo(0);
    }
  });
  it('throws them up, then lets them fall below the card', () => {
    for (const p of pieces) {
      expect(Math.min(...p.y)).toBeLessThan(-40);
      expect(p.y[STEPS.length - 1]).toBeGreaterThan(100);
    }
  });
  it('covers both sides and uses every colour', () => {
    expect(pieces.filter((p) => p.x[0] < 0)).toHaveLength(18);
    expect(new Set(pieces.map((p) => p.color))).toEqual(new Set(['red', 'blue']));
  });
});
