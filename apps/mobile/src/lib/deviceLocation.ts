import * as Location from 'expo-location';
import type { Point } from '@transport/shared';

const LOCATION_TIMEOUT_MS = 10_000;

/** Device position, or null on denial, timeout or error. Pass `{ ask: false }` to never prompt. */
export async function getDeviceLocation(opts: { ask?: boolean } = {}): Promise<Point | null> {
  const ask = opts.ask ?? true;
  try {
    // ask=false: use the position only if permission was already granted; never show a prompt.
    const perm = ask
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS)),
    ]);
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}
