export type StopsView = 'nearby' | 'map';

// Kept for as long as the app runs, so the switch stays where it was after planning a trip.
let current: StopsView = 'nearby';
const listeners = new Set<() => void>();

export const getStopsView = (): StopsView => current;

/** Shows the list if the map is up, and the map if the list is. */
export function swapStopsView(): void {
  current = current === 'map' ? 'nearby' : 'map';
  listeners.forEach((l) => l());
}

export function onStopsView(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
