import { useEffect, useState } from 'react';
import type { Point } from '@transport/shared';
import { lastDevicePlace } from '../lib/deviceLocation';

const LAST_PLACE_MS = 500;

/** Where the phone last was, for the map to open on. undefined until known, for half a second at most. */
export function useLastPlace(): Point | null | undefined {
  const [place, setPlace] = useState<Point | null>();
  useEffect(() => {
    const settle = (at: Point | null) => setPlace((was) => (was === undefined ? at : was));
    const id = setTimeout(() => settle(null), LAST_PLACE_MS);
    void lastDevicePlace().then(settle);
    return () => clearTimeout(id);
  }, []);
  return place;
}
