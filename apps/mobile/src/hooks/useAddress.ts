import { useEffect, useState } from 'react';
import type { Point } from '@transport/shared';
import { addressAt } from '../lib/address';

const SETTLE_MS = 800;

/** The address of the phone's position; null until known, or when there is none. */
export function useAddress(at: Point | null | undefined): string | null {
  const [address, setAddress] = useState<string | null>(null);
  const lat = at?.lat;
  const lng = at?.lng;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return setAddress(null);
    let current = true;
    // Waits for the position to settle: the phone limits how often it looks addresses up.
    const timer = setTimeout(() => {
      void addressAt({ lat, lng }).then((found) => {
        if (current) setAddress(found);
      });
    }, SETTLE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [lat, lng]);
  return address;
}
