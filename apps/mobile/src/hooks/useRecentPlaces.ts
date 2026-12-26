import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { createRecentStore } from '../lib/recentPlaces';

export const recentPlaces = createRecentStore(AsyncStorage, 'recent-places');
/** Bus stops, kept as places. */
export const recentStops = createRecentStore(AsyncStorage, 'recent-stops');

function useRecent(store: typeof recentPlaces) {
  useEffect(() => void store.load(), [store]);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** The places last picked as a destination, newest first; null until read. */
export const useRecentPlaces = () => useRecent(recentPlaces);

/** The stops last opened from the search, newest first; null until read. */
export const useRecentStops = () => useRecent(recentStops);
