import { sampleFixFor, type ActiveTrip } from '@transport/shared';
import { useEffect, useRef, useState } from 'react';
import type { LocationState, TripFix } from '../lib/tripLocation';

/** How often the pretend phone reports, in real ms: 12 virtual s, well inside a fix's 30 virtual s of freshness. */
const POLL_MS = 1000;
const request = async () => {};

/**
 * The sample trip's pretend location, in the same shape as useTripLocation: always granted, never prompts.
 * While active, reports sampleFixFor the trip every second of real time, on the trip's virtual clock (now).
 * waitSince: the virtual time the current leg became current, or the app last came back to the front.
 */
export function useSampleLocation(
  active: boolean, trip: ActiveTrip | null, now: () => number, waitSince: number,
): { state: LocationState; fix: TripFix | null; request(): Promise<void> } {
  const [fix, setFix] = useState<TripFix | null>(null);
  // The poll reads the latest trip and waitSince without restarting.
  const latest = useRef({ trip, waitSince });
  latest.current = { trip, waitSince };

  useEffect(() => {
    if (!active) return;
    const poll = () => {
      const { trip: t, waitSince: since } = latest.current;
      const f = t?.sample ? sampleFixFor(t, now(), since) : null;
      setFix(f && { ...f, heading: null });
    };
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      clearInterval(id);
      setFix(null);
    };
  }, [active, now]);

  return { state: 'granted', fix, request };
}
