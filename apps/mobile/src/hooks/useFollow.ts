import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import type { Point } from '@transport/shared';
import { turnedEnough } from '../lib/compass';

export const FOLLOW_MS = 800;
/** The map comes round this long after the phone, in steps this far apart. Each step takes over from the one before. */
const TURN_MS = 250;
const STEP_MS = 100;

type View = {
  at: Point;
  zoom: number;
  pitch: number;
  /** Covered at the top and the foot of the map, in points. */
  top: number;
  bottom: number;
};

/**
 * Keeps the rider in place on the map while `on`, with the way ahead up. That is the way the phone is facing with `byPhone`,
 * for as long as the compass knows it, and `bearing` otherwise. Gives back what to call as the phone turns, null when the
 * compass cannot say.
 */
export function useFollow({ camera, on, at, zoom, pitch, top, bottom, bearing, byPhone }: View & {
  camera: RefObject<CameraRef | null>;
  on: boolean;
  bearing: number;
  byPhone: boolean;
}): (facing: number | null) => void {
  const facing = useRef<number | null>(null);
  /** The way the map was last sent to face by the phone, or null when the phone does not lead. */
  const sent = useRef<number | null>(null);
  /** When the map is done moving in behind the rider. */
  const inPlace = useRef(0);
  const step = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { lat, lng } = at;

  const go = useCallback(() => {
    clearTimeout(step.current);
    step.current = undefined;
    const phone = byPhone ? facing.current : null;
    const now = Date.now();
    // The phone starting or ceasing to lead can take the map right round: no faster than moving in.
    if ((phone === null) !== (sent.current === null)) inPlace.current = now + FOLLOW_MS;
    sent.current = phone;
    const way = phone ?? bearing;
    camera.current?.easeTo({
      center: [lng, lat], zoom, pitch, bearing: ((way % 360) + 360) % 360, padding: { top, right: 0, bottom, left: 0 },
      ...(phone === null ? { duration: FOLLOW_MS } : { duration: Math.max(TURN_MS, inPlace.current - now), easing: 'linear' as const }),
    });
  }, [camera, lat, lng, zoom, pitch, top, bottom, bearing, byPhone]);

  // Before the effect below, so that it moves in at the slower pace.
  useEffect(() => {
    if (on) inPlace.current = Date.now() + FOLLOW_MS;
  }, [on, zoom, top, bottom]);
  const latest = useRef<(() => void) | null>(null);
  useEffect(() => {
    latest.current = on ? go : null;
    if (on) go();
  }, [on, go]);
  useEffect(() => () => clearTimeout(step.current), []);

  return useCallback((next: number | null) => {
    facing.current = next;
    if (!byPhone || step.current !== undefined || !turnedEnough(sent.current, next)) return;
    step.current = setTimeout(() => {
      step.current = undefined;
      latest.current?.();
    }, STEP_MS);
  }, [byPhone]);
}
