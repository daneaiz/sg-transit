export type StopsView = 'nearby' | 'map' | 'saved';

// Kept for as long as the app runs, so the switch stays where it was after planning a trip.
let current: StopsView = 'nearby';

export const getStopsView = (): StopsView => current;

export function setStopsView(view: StopsView): void {
  current = view;
}
