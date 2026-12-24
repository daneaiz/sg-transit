import { useEffect, useState } from 'react';
import type { Point } from '@transport/shared';
import { addressAt } from '../lib/address';

/** The address of the phone's position; null until known, or when there is none. */
export function useAddress(at: Point | null | undefined): string | null {
  const [address, setAddress] = useState<string | null>(null);
  const lat = at?.lat;
  const lng = at?.lng;
  useEffect(() => {
    if (lat === undefined || lng === undefined) return setAddress(null);
    let current = true;
    void addressAt({ lat, lng }).then((found) => {
      if (current) setAddress(found);
    });
    return () => {
      current = false;
    };
  }, [lat, lng]);
  return address;
}
