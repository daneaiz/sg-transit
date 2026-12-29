import { router } from 'expo-router';
import type { PlaceResult } from '@transport/shared';

type Listener = (to: PlaceResult) => void;
const listeners = new Set<Listener>();

/** Starts planning a trip to a place, from any screen: goes back to Home, which opens the planner with it filled in. */
export function planTo(to: PlaceResult): void {
  listeners.forEach((l) => l(to));
  if (router.canDismiss()) router.dismissTo('/');
}

/** For Home, which shows the planner. Returns how to stop listening. */
export function onPlanTo(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
