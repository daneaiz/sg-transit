import { router } from 'expo-router';
import { findRoute } from '@transport/shared';

/** Opens the ride screen for a service at a stop, or the stop itself when the bus goes no further. */
export function openRide(stop: string, bus: { service: string; destination?: string }) {
  if (!findRoute(bus.service, stop, bus.destination)) return router.push(`/stop/${stop}`);
  router.push({
    pathname: '/ride/[stop]/[service]',
    params: { stop, service: bus.service, ...(bus.destination && { to: bus.destination }) },
  });
}
