import * as Location from 'expo-location';
import type { Point } from '@transport/shared';
import { isBetterFix, toFix, type TripFix } from './tripLocation';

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

/**
 * Where the phone last was, at once and perhaps out of date: somewhere to open a map, never somewhere to plan from.
 * Never prompts. null when unknown.
 */
export async function lastDevicePlace(): Promise<Point | null> {
  try {
    if ((await Location.getForegroundPermissionsAsync()).status !== 'granted') return null;
    const pos = await Location.getLastKnownPositionAsync();
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

const REFINE_MS = 20_000;
/** As close as a phone gets among buildings: no need to look on. */
const ENOUGH_M = 12;

/**
 * Follows up a quick position, which can be 100 m out, with closer ones as GPS finds them. Gives up after 20 s.
 * Never prompts. Returns a function that stops it.
 */
export function refineDeviceLocation(onBetter: (at: Point) => void): () => void {
  let best: TripFix | null = null;
  let stopped = false;
  let subscription: Location.LocationSubscription | undefined;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    subscription?.remove();
    subscription = undefined;
  };
  const timer = setTimeout(stop, REFINE_MS);
  void (async () => {
    try {
      if ((await Location.getForegroundPermissionsAsync()).status !== 'granted' || stopped) return;
      const s = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
        (location) => {
          const f = toFix(location);
          if (stopped || !isBetterFix(best, f, Date.now())) return;
          best = f;
          onBetter({ lat: f.lat, lng: f.lng });
          if (f.accuracy <= ENOUGH_M) stop();
        },
      );
      if (stopped) s.remove();
      else subscription = s;
    } catch {
      // Keep the quick position.
    }
  })();
  return stop;
}
