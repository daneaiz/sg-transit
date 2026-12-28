import { distanceKm } from '@transport/shared';
import { rulerOf } from './ruler';
import { placeOf } from './spotView';

const LAT = 1.33;

describe('rulerOf', () => {
  it('shows a round distance that fits, whatever the zoom', () => {
    for (let zoom = 9; zoom <= 20; zoom += 0.1) {
      const { label, width } = rulerOf(zoom, LAT, 100);
      expect(label).toMatch(/^[125]0{0,2} k?m$/);
      expect(width).toBeLessThanOrEqual(100);
      expect(width).toBeGreaterThan(39);
    }
  });
  it('is as long as that distance is on the map', () => {
    const { label, width } = rulerOf(15, LAT, 100);
    expect(label).toBe('200 m');
    const size = { width: 400, height: 400 }, padding = { top: 0, right: 0, bottom: 0, left: 0 };
    const east = { lat: LAT, lng: 103.85 + width * (360 / (512 * 2 ** 15)) };
    const { x } = placeOf(east, { center: [103.85, LAT], zoom: 15, padding }, size);
    expect(x - 200).toBeCloseTo(width);
    // Off by the little that the two ideas of the size of the earth differ.
    expect(distanceKm({ lat: LAT, lng: 103.85 }, east)).toBeCloseTo(0.2, 2);
  });
  it('has a length even closer in than it knows', () => expect(rulerOf(24, LAT, 100).label).toBe('5 m'));
});
