import { useEffect, useRef, useState } from 'react';
import { Easing } from 'react-native';
import { distanceKm, type Point } from '@transport/shared';

/** The map camera's own, so that a dot it follows holds still on the screen. */
const EASE = Easing.bezier(0.42, 0, 0.58, 1);
/** Further than this is a new place rather than a move. */
const JUMP_KM = 1;

/** A place on the map that glides to each new one rather than jumping there. */
export function useGlide(to: Point, ms: number): Point {
  const { lat, lng } = to;
  const [at, setAt] = useState<Point>({ lat, lng });
  const last = useRef(at);
  useEffect(() => {
    const from = last.current;
    const move = (p: Point) => {
      last.current = p;
      setAt(p);
    };
    if (from.lat === lat && from.lng === lng) return;
    const start = performance.now();
    const far = distanceKm(from, { lat, lng }) > JUMP_KM;
    let frame = 0;
    const step = () => {
      const share = far ? 1 : Math.min((performance.now() - start) / ms, 1);
      const eased = EASE(share);
      move(share === 1 ? { lat, lng } : { lat: from.lat + (lat - from.lat) * eased, lng: from.lng + (lng - from.lng) * eased });
      if (share < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [lat, lng, ms]);
  return at;
}
