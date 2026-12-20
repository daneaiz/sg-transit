import { inSingapore } from '@transport/shared';
import type { PlaceResult, Point } from '@transport/shared';

export type Origin =
  | { kind: 'place'; point: Point; label: string }
  | { kind: 'device'; point: Point }
  | { kind: 'none' };

/** Picked place wins; device location only counts inside Singapore. */
export function resolveOrigin(place: PlaceResult | null, device: Point | null): Origin {
  if (place) return { kind: 'place', point: { lat: place.lat, lng: place.lng }, label: place.building || place.address };
  if (device && inSingapore(device)) return { kind: 'device', point: device };
  return { kind: 'none' };
}
