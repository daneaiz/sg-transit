import { formatKm } from '@transport/shared';
import { WORLD } from './rideView';

const AROUND_KM = 40_075.017;
/** The lengths a ruler may show, in km. */
const LENGTHS = [0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/** The longest round distance that fits in `most` points on a flat map, and how long it is there, in points. */
export function rulerOf(zoom: number, lat: number, most: number): { label: string; width: number } {
  const kmPerPoint = (AROUND_KM * Math.cos((lat * Math.PI) / 180)) / (WORLD * 2 ** zoom);
  const km = LENGTHS.findLast((l) => l / kmPerPoint <= most) ?? LENGTHS[0];
  return { label: km < 1 ? formatKm(km) : `${km} km`, width: km / kmPerPoint };
}
