import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getDeviceLocation, recentDevicePlace, refineDeviceLocation } from '../lib/deviceLocation';
import type { Located } from '../lib/locationCheck';
import { useAppActive } from './useAppActive';
import { useTripLocation } from './useTripLocation';

// Outside the hook, which remounts: only the first lookup of the session may prompt by itself.
let askedOnce = false;

/**
 * Where the phone is, looked up whenever the screen or app comes to the front.
 * Starts from one found a moment ago, if any. Then a quick position, and closer ones for a little while.
 * device is undefined until the first answer, and null when there is no position to use.
 */
export function useDeviceLocation() {
  // Permission only: this never watches the position.
  const { state, request } = useTripLocation(false);
  const [device, setDevice] = useState<Located | null | undefined>(recentDevicePlace);
  const active = useAppActive();
  const seq = useRef(0);
  const stopRefining = useRef<() => void>(() => {});
  const denied = state === 'denied';
  const permitted = state === 'granted' || state === 'imprecise';

  const locate = useCallback(async (forceAsk = false) => {
    const mine = ++seq.current;
    const ask = forceAsk || !askedOnce;
    askedOnce = true;
    const loc = await getDeviceLocation({ ask });
    // A timed-out lookup keeps the last position.
    if (mine === seq.current) {
      setDevice((prev) => loc ?? prev ?? null);
      stopRefining.current();
      stopRefining.current = refineDeviceLocation((at) => {
        if (mine === seq.current) setDevice(at);
      });
    }
    return loc;
  }, []);

  // `permitted` looks again once permission is given.
  useFocusEffect(
    useCallback(() => {
      if (active) void locate();
      return () => stopRefining.current();
    }, [active, permitted, locate]), // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    if (denied) setDevice(null);
  }, [denied]);

  useEffect(() => () => {
    seq.current++;
    stopRefining.current();
  }, []);

  return { device, locate, state, request };
}
