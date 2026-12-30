import { stops as allStops, type BusStop, type Point } from '@transport/shared';

const M_PER_DEGREE = 111_320;
const cosOf = (lat: number) => Math.cos((lat * Math.PI) / 180);

/** How a map lies: where its middle is, how far in it is, and how it is turned, in degrees. */
export type View = { center: Point; zoom: number; bearing: number };

/** The closest stop to a spot. Quick enough to ask on every frame of a drag. */
export function closestStop(at: Point, stops: BusStop[] = allStops): BusStop | null {
  const k = cosOf(at.lat);
  let best: BusStop | null = null;
  let least = Infinity;
  for (const s of stops) {
    const x = (s.lng - at.lng) * k, y = s.lat - at.lat;
    const far = x * x + y * y;
    if (far < least) [best, least] = [s, far];
  }
  return best;
}

/** Room a stop needs from the edge of the map to count as on it, in points. */
const INSIDE = 10;

/** The stop closest to the middle of a map this many points wide and tall, or null when none is on it. */
export function middleStop({ center, zoom, bearing }: View, size: { width: number; height: number }, stops?: BusStop[]): BusStop | null {
  const stop = closestStop(center, stops);
  if (!stop) return null;
  const perPoint = (78271.5 * cosOf(center.lat)) / 2 ** zoom;
  const x = ((stop.lng - center.lng) * M_PER_DEGREE * cosOf(center.lat)) / perPoint, y = ((stop.lat - center.lat) * M_PER_DEGREE) / perPoint;
  const turn = (bearing * Math.PI) / 180;
  const across = Math.abs(x * Math.cos(turn) - y * Math.sin(turn)), along = Math.abs(x * Math.sin(turn) + y * Math.cos(turn));
  return across <= size.width / 2 - INSIDE && along <= size.height / 2 - INSIDE ? stop : null;
}
