export type Point = { lat: number; lng: number };

/** Straight-line distance in km. */
export function distanceKm(a: Point, b: Point) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Compass direction from a to b: 0 is north, 90 east. */
export function bearing(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const latA = a.lat * rad, latB = b.lat * rad, dLng = (b.lng - a.lng) * rad;
  const y = Math.sin(dLng) * Math.cos(latB);
  const x = Math.cos(latA) * Math.sin(latB) - Math.sin(latA) * Math.cos(latB) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

export const formatKm = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);
