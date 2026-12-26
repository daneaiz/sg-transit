import * as Location from 'expo-location';
import type { Point } from '@transport/shared';
import { isRough, type Located } from './locationCheck';
import { isBetterFix, quickOrLast, stillGood, toFix, type TripFix } from './tripLocation';

const LOCATION_TIMEOUT_MS = 10_000;

// Shared by every screen, so that opening one does not start again from a rough position.
let closest: TripFix | null = null;

const pointOf = (f: TripFix): Located => ({ lat: f.lat, lng: f.lng, accuracy: f.accuracy });

/** The position found a moment ago, on whichever screen; undefined when there is none recent enough. */
export function recentDevicePlace(): Located | undefined {
  const fix = stillGood(closest, Date.now());
  return fix ? pointOf(fix) : undefined;
}

/** The position the app last went by, however old; null when there has been none. */
export const lastUsedFix = (): TripFix | null => closest;

/** Device position, or null on denial, timeout or error. Pass `{ ask: false }` to never prompt. */
export async function getDeviceLocation(opts: { ask?: boolean } = {}): Promise<Located | null> {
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
    if (!pos) return null;
    closest = quickOrLast(closest, toFix(pos), Date.now());
    return pointOf(closest);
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

const REFINE_MS = 60_000;
/** While the position is still rough, as with Wi-Fi off indoors: it may be turned on yet. */
const REFINE_ROUGH_MS = 300_000;
/** As close as a phone gets among buildings: no need to look on. */
const ENOUGH_M = 12;

/**
 * Follows up a quick position, which can be 100 m out, with closer ones as GPS finds them. Gives up after a minute, or
 * five while the position is still rough.
 * Never prompts. Returns a function that stops it.
 */
export function refineDeviceLocation(onBetter: (at: Located) => void): () => void {
  let stopped = false;
  let subscription: Location.LocationSubscription | undefined;
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    subscription?.remove();
    subscription = undefined;
  };
  const began = Date.now();
  const tire = () => {
    const now = Date.now();
    if (now - began < REFINE_ROUGH_MS && isRough(stillGood(closest, now)?.accuracy ?? Infinity)) timer = setTimeout(tire, REFINE_MS);
    else stop();
  };
  let timer = setTimeout(tire, REFINE_MS);
  void (async () => {
    try {
      if ((await Location.getForegroundPermissionsAsync()).status !== 'granted' || stopped) return;
      const s = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
        (location) => {
          const f = toFix(location);
          if (stopped || !isBetterFix(stillGood(closest, Date.now()), f, Date.now())) return;
          closest = f;
          onBetter(pointOf(f));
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
