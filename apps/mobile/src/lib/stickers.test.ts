import { BADGES } from '@transport/shared';
import { STICKERS, TILT } from './stickers';

it('has pictures and a slight lean for every badge', () => {
  for (const b of BADGES) {
    expect(STICKERS[b.id].levels).toHaveLength(b.levels.length);
    expect(Math.abs(TILT[b.id])).toBeGreaterThanOrEqual(2);
    expect(Math.abs(TILT[b.id])).toBeLessThanOrEqual(4);
  }
});
