import { useEffect, useState } from 'react';
import type { Point } from '@transport/shared';
import { addressAt } from '../lib/address';
import { addressSpot } from '../lib/locationCheck';

const SETTLE_MS = 800;

/** The address of the phone's position, or only its road; null until known, or when there is none. */
export function useAddress(at: Point | null | undefined, road = false): string | null {
  const [address, setAddress] = useState<string | null>(null);
  // GPS sends a slightly different position every second, each of which would cancel the lookup before it.
  const [spot, setSpot] = useState<Point | null>(null);
  const next = addressSpot(spot, at);
  if (next?.lat !== spot?.lat || next?.lng !== spot?.lng) setSpot(next);
  const lat = next?.lat;
  const lng = next?.lng;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return setAddress(null);
    let current = true;
    // Waits for the position to settle: the phone limits how often it looks addresses up.
    const timer = setTimeout(() => {
      void addressAt({ lat, lng }, road).then((found) => {
        if (current) setAddress(found);
      });
    }, SETTLE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [lat, lng, road]);
  return address;
}
