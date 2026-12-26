import * as Location from 'expo-location';
import type { Point } from '@transport/shared';

/**
 * The street address at a place, such as "82 MacPherson Ln", as the phone's own maps know it. null when there is none.
 * road: only the road's name, for a position too rough to tell the building.
 */
export async function addressAt(at: Point, road = false): Promise<string | null> {
  try {
    const [found] = await Location.reverseGeocodeAsync({ latitude: at.lat, longitude: at.lng });
    if (!found) return null;
    if (road) return found.street || found.district || null;
    return [found.streetNumber, found.street].filter(Boolean).join(' ') || found.name || null;
  } catch {
    return null;
  }
}
