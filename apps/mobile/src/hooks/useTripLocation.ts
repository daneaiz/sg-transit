import type { Fix } from '@transport/shared';
import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { permissionState, toFix, type LocationState } from '../lib/tripLocation';
import { useAppActive } from './useAppActive';

/**
 * Foreground location for a trip. Watches only while `active`, permitted and the app is in front.
 * Never prompts by itself; only `request` does.
 */
export function useTripLocation(active: boolean): { state: LocationState; fix: Fix | null; request(): Promise<void> } {
  const appActive = useAppActive();
  const [permission, setPermission] = useState<Location.LocationPermissionResponse | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);

  // Read again on every return to the app: the answer may have been changed in Settings.
  useEffect(() => {
    if (!appActive) return;
    let stale = false;
    Location.getForegroundPermissionsAsync().then(
      (p) => {
        if (!stale) setPermission(p);
      },
      () => {},
    );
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
        if (!stopped) setFix(toFix(location));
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
    };
  }, [watching]);

  const request = useCallback(async () => {
    try {
      setPermission(await Location.requestForegroundPermissionsAsync());
    } catch {
      // Keep what is known; the card stays up to try again.
    }
  }, []);

  return { state: permissionState(permission, fix?.accuracy ?? null), fix, request };
}
