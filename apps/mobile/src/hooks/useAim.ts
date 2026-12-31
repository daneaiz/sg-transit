import { useEffect, useRef, useState, type RefObject } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Point } from '@transport/shared';
import type { AimState } from '../components/AimPin';
import { locateTarget } from '../lib/mapData';
import { SCREEN_MS, SPOT_MS } from '../lib/motion';
import { closestPicked, pickedPoint, type Picked } from '../lib/stationMap';

type Change = NativeSyntheticEvent<ViewStateChangeEvent>;

/** Where the pin is when the map opens, or as soon as that is known. onLift: the map is being moved, so nothing is picked. */
export type Aim = {
  first: Picked;
  onLift(): void;
  /** Where a search led, for the map to go to and the pin to stand on. The one who gives it knows what is there, so nothing is picked. */
  to?: Point | null;
  /** What the pin drops on once the map rests. Left out: the closest stop or station. */
  closest?(view: ViewStateChangeEvent): Picked;
};

/** The map can come to rest for a moment between two moves of the same hand. */
const REST_MS = 120;

/**
 * For a map that is moved under a pin: lifts the pin with the map in hand, and drops it on the closest stop or station once
 * the map rests, which glides that under the pin. Does nothing without `aim`.
 */
export function useAim({ aim, ready, camera, onPick }: {
  aim: Aim | undefined;
  ready: boolean;
  camera: RefObject<CameraRef | null>;
  onPick(picked: Picked): void;
}) {
  const still = useReducedMotion();
  const first = aim?.first ?? null;
  const to = aim?.to ?? null;
  const [opened] = useState(first);
  const [pin, setPin] = useState<AimState>('none');
  const used = useRef(false);
  const inHand = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const land = (picked: Picked, ms = SCREEN_MS, zoom?: number) => {
    onPick(picked);
    dropOn(pickedPoint(picked), ms, zoom);
  };
  const dropOn = (at: Point | undefined, ms: number, zoom?: number) => {
    clearTimeout(timer.current);
    used.current = true;
    inHand.current = false;
    if (!at) return setPin('none');
    const duration = still ? 0 : ms;
    camera.current?.easeTo({ center: [at.lng, at.lat], ...(zoom !== undefined && { zoom }), duration });
    setPin('up');
    timer.current = setTimeout(() => setPin('down'), duration);
  };
  const lift = () => {
    clearTimeout(timer.current);
    if (inHand.current) return;
    used.current = true;
    inHand.current = true;
    setPin('up');
    aim?.onLift();
  };

  // Where the trip starts can become known after the map has opened.
  useEffect(() => {
    if (!ready || used.current || !first) return;
    // Already in the middle.
    if (first === opened) {
      used.current = true;
      setPin('down');
    } else land(first);
  }, [ready, first]);

  // Comes after the one above, as what was searched for goes before where the trip starts.
  useEffect(() => {
    if (ready && to) dropOn(to, SPOT_MS, locateTarget(to).zoom);
  }, [ready, to]);

  /** The closest to a spot, wherever the map is now. false: nothing is near it. */
  const landNear = (at: Point, ms: number, zoom: number) => {
    const picked = closestPicked(at, zoom);
    if (picked) land(picked, ms, zoom);
    return picked !== null;
  };
  const moving = (e: Change) => {
    if (aim && (inHand.current || e.nativeEvent.userInteraction)) lift();
  };
  const rested = (e: Change) => {
    // Read now: it is asked for once the map has rested.
    const view = e.nativeEvent;
    const { center: [lng, lat], zoom, userInteraction } = view;
    if (!aim || !(inHand.current || userInteraction)) return;
    lift();
    timer.current = setTimeout(() => land(aim.closest ? aim.closest(view) : closestPicked({ lat, lng }, zoom)), REST_MS);
  };
  return { pin, land, landNear, moving, rested };
}
