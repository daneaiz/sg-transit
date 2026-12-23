import { rideClockNow, type ActiveTrip } from '@transport/shared';
import { useCallback } from 'react';

/**
 * The ride's clock: real time on a real trip, the sample's sped-up virtual time on a sample trip (see sampleTime).
 * now() is stable while the trip's clock is the same, so effects that use it do not restart.
 */
export function useTripClock(trip: ActiveTrip | null): { now(): number } {
  const sampleFrom = trip?.sample ? trip.startedAt : null;
  const now = useCallback(
    () => rideClockNow(sampleFrom === null ? null : { sample: true, startedAt: sampleFrom }, Date.now()),
    [sampleFrom],
  );
  return { now };
}
