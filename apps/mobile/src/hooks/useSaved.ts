import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlaceResult } from '@transport/shared';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createListStore } from '../lib/listStore';
import {
  busKey, isSavedBus, isSavedPlace, isSavedTrip, placeKey, toggled, tripKey, visitedByTrip, withoutMade,
  type SavedBus, type SavedTrip,
} from '../lib/savedThings';
import { questStore } from './useQuest';

export const savedBuses = createListStore(AsyncStorage, 'saved-buses', isSavedBus);
export const savedTrips = createListStore(AsyncStorage, 'saved-trips', isSavedTrip);
export const savedPlaces = createListStore(AsyncStorage, 'saved-places', isSavedPlace);

// A finished trip has got the rider to a place on the list, or was one they had planned.
let handled = questStore.getLastResult();
questStore.subscribe(() => {
  const result = questStore.getLastResult();
  if (result === handled) return;
  handled = result;
  if (!result?.entry.finished || result.sample || !result.end) return;
  const now = Date.now();
  const trip = { to: result.entry.to, end: result.end };
  void savedPlaces.update((l) => visitedByTrip(l, trip, now));
  void savedTrips.update((l) => withoutMade(l, trip, now));
});

/** A saved list, kept up to date. ready: it has been read, or could not be. */
export function useSavedList<T>(store: ReturnType<typeof createListStore<T>>) {
  const items = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [tried, setTried] = useState(store.isReady);
  useEffect(() => {
    void store.load().then(() => setTried(true));
  }, [store]);
  return { items, ready: tried };
}

// Each saves what is not saved and takes out what is, and is false when the phone would not have it.
export const toggleBus = (b: SavedBus) => savedBuses.update((l) => toggled(l, b, busKey));
export const toggleTrip = (t: SavedTrip) => savedTrips.update((l) => toggled(l, t, tripKey));
/** Saves a trip, in place of one between the same two places. False when the phone would not have it. */
export const putTrip = (t: SavedTrip) => savedTrips.update((l) => [t, ...l.filter((x) => tripKey(x) !== tripKey(t))]);
export const togglePlace = (place: PlaceResult) =>
  savedPlaces.update((l) => toggled(l, { place }, (x) => placeKey(x.place)));

export const savedText = (name: string, on: boolean) => `${name} is ${on ? 'in' : 'out of'} Saved`;
