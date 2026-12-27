import { spotView } from './spotView';

const stop = { lat: 1.34, lng: 103.88 };
const size = { width: 390, height: 200 };

describe('spotView', () => {
  it('looks at the stop from close by when the rider is not known, or abroad', () => {
    const alone = spotView(stop, null, size, 60);
    expect(alone.zoom).toBe(16);
    expect(alone.center[0]).toBeCloseTo(stop.lng);
    expect(alone.center[1]).toBeCloseTo(stop.lat);
    expect(spotView(stop, { lat: 51.5, lng: 0 }, size, 60)).toEqual(alone);
  });
  it('takes in the rider too, from further out the further they are', () => {
    const near = spotView(stop, { lat: 1.344, lng: 103.88 }, size, 60);
    const far = spotView(stop, { lat: 1.38, lng: 103.88 }, size, 60);
    expect(near.center[1]).toBeCloseTo(1.342);
    expect(near.zoom).toBeLessThan(16);
    expect(far.zoom).toBeLessThan(near.zoom);
  });
  it('keeps clear of what covers the top', () => expect(spotView(stop, null, size, 60).padding.top).toBeGreaterThan(60));
});
