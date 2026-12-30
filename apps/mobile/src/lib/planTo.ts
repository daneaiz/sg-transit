import { router } from 'expo-router';
import type { PlaceResult } from '@transport/shared';
import type { Going } from '../components/SavedPanel';

type Listener = (going?: Going) => void;
const listeners = new Set<Listener>();

/** Opens the planner from any screen, on a trip if given one: goes back to the first screen, which shows it. */
export function planTrip(going?: Going): void {
  listeners.forEach((l) => l(going));
  if (router.canDismiss()) router.dismissTo('/');
}

/** Starts planning a trip to a place, from where the phone is. */
export const planTo = (to: PlaceResult): void => planTrip({ from: null, to });

/** For the screen that shows the planner. Returns how to stop listening. */
export function onPlanTrip(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
