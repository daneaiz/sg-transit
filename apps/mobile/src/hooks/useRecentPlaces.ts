import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { createRecentStore } from '../lib/recentPlaces';

export const recentPlaces = createRecentStore(AsyncStorage);

/** The places last picked as a destination, newest first; null until read. */
export function useRecentPlaces() {
  useEffect(() => void recentPlaces.load(), []);
  return useSyncExternalStore(recentPlaces.subscribe, recentPlaces.get, recentPlaces.get);
}
