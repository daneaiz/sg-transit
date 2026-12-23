import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import {
  coarseSince, permissionState, readPermission, toFix, type LocationPermission, type LocationState, type TripFix,
} from '../lib/tripLocation';
import { useAppActive } from './useAppActive';

/**
 * Foreground location for a trip. Watches only while `active`, permitted and the app is in front.
 * Never prompts by itself; only `request` does.
 */
export function useTripLocation(active: boolean): { state: LocationState; fix: TripFix | null; request(): Promise<void> } {
  const appActive = useAppActive();
  const [permission, setPermission] = useState<LocationPermission | null>(null);
  const [fix, setFix] = useState<TripFix | null>(null);
  // Since when fixes have been worse than 1 km: where the phone cannot say, sustained poor fixes mean imprecise.
  const [coarse, setCoarse] = useState<number | null>(null);

  // Read again on every return to the app: the answer may have been changed in Settings.
  useEffect(() => {
    if (!appActive) return;
    let stale = false;
    void readPermission(() => Location.getForegroundPermissionsAsync()).then((p) => {
      if (!stale) setPermission(p);
    });
    return () => {
      stale = true;
    };
  }, [appActive]);

  const watching = active && appActive && permission?.status === 'granted';

  useEffect(() => {
    if (!watching) return;
    let stopped = false;
    let subscription: Location.LocationSubscription | undefined;
    // Time-based with no distance filter, so fixes keep arriving while standing still.
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, timeInterval: 2000, distanceInterval: 0 },
      (location) => {
        if (stopped) return;
        const f = toFix(location);
        setFix(f);
        setCoarse((since) => coarseSince(since, f));
      },
    ).then(
      (s) => {
        if (stopped) s.remove();
        else subscription = s;
      },
      () => {}, // Location services unavailable: the trip carries on without fixes.
    );
    return () => {
      stopped = true;
      subscription?.remove();
      setFix(null);
      setCoarse(null);
    };
  }, [watching]);

  const request = useCallback(async () => {
    try {
      setPermission(await Location.requestForegroundPermissionsAsync());
    } catch {
      // Keep what is known; the card stays up to try again.
    }
  }, []);

  return { state: permissionState(permission, fix && coarse !== null ? fix.at - coarse : null), fix, request };
}
