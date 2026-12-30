import { distanceKm, nearestStops, stops, type BusStop } from '@transport/shared';
import { closestStop, middleStop } from './nearMiddle';

const at = { lat: 1.326, lng: 103.89 };
const stop = (lat: number, lng: number) => ({ code: '1', name: 'A', road: 'B', lat, lng }) as BusStop;
const phone = { width: 390, height: 600 };

it('finds the same stop as measuring each', () => {
  for (const p of [at, { lat: 1.3, lng: 103.8 }, { lat: 1.44, lng: 103.78 }]) {
    expect(distanceKm(p, closestStop(p)!)).toBeCloseTo(nearestStops(stops, p, 1)[0].km, 4);
  }
});

describe('middleStop', () => {
  // About 111 m a step, which is some 93 points this far in.
  const north = [stop(at.lat + 0.003, at.lng)], east = [stop(at.lat, at.lng + 0.003)];
  const view = { center: at, zoom: 16, bearing: 0 };

  it('sees a stop above the middle, but not one as far to the side', () => {
    expect(middleStop(view, phone, north)).toBe(north[0]);
    expect(middleStop(view, phone, east)).toBeNull();
  });
  it('goes by how the map is turned', () => {
    expect(middleStop({ ...view, bearing: 90 }, phone, north)).toBeNull();
    expect(middleStop({ ...view, bearing: 90 }, phone, east)).toBe(east[0]);
  });
  it('sees further from further out', () => expect(middleStop({ ...view, zoom: 14 }, phone, east)).toBe(east[0]));
  it('finds nothing out at sea', () => expect(middleStop({ center: { lat: 1.15, lng: 103.9 }, zoom: 15, bearing: 0 }, phone)).toBeNull());
});
