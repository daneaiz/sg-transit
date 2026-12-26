import { burst, burstAround, STEPS } from './confetti';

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

describe('burstAround', () => {
  const pieces = burstAround(70, 180, ['red', 'blue'], () => 0.5);

  it('starts every piece in the middle', () => {
    for (const p of pieces) {
      expect(p.x[0]).toBeCloseTo(0);
      expect(p.y[0]).toBeCloseTo(0);
    }
  });
  it('sends as many to every side, about as far', () => {
    const early = pieces.map((p) => ({ x: p.x[2], y: p.y[2] }));
    const middle = (side: 'x' | 'y') => early.reduce((sum, e) => sum + e[side], 0) / early.length;
    expect(Math.abs(middle('x'))).toBeLessThan(10);
    // They have begun to fall a little.
    expect(Math.abs(middle('y'))).toBeLessThan(20);
    for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = early.filter((e) => e.x * sx > 0 && e.y * sy > 0).length;
      expect(n).toBeGreaterThanOrEqual(13);
    }
  });
  it('then lets them all fall', () => {
    for (const p of pieces) expect(p.y[STEPS.length - 1]).toBeGreaterThan(p.y[2]);
  });
});
