import type { Kept } from '../lib/kept';
import { savedStops, useFavourites } from './useFavourites';
import { savedGates } from './useGates';
import { pinStore } from './usePins';
import { recentPlaces, recentStops, useRecentPlaces, useRecentStops } from './useRecentPlaces';
import { savedBuses, savedPlaces, savedTrips, useSavedList } from './useSaved';

/** What is saved on this phone, or null until all of it has been read. */
export function useKept(): Kept | null {
  const { codes } = useFavourites();
  const lists = [useSavedList(savedBuses), useSavedList(savedTrips), useSavedList(savedPlaces), useSavedList(savedGates)] as const;
  const places = useRecentPlaces(), stops = useRecentStops();
  if (!lists.every((l) => l.ready) || !places || !stops) return null;
  const [buses, trips, wanted, gates] = lists.map((l) => l.items.length);
  return { stops: codes.length, buses, trips, places: wanted, shortcuts: gates, recent: places.length + stops.length > 0 };
}

/** Erases all of it. False when some of it could not be read, and so was left. */
export async function eraseKept(): Promise<boolean> {
  const done = await Promise.all([
    savedStops.clear(), pinStore.clear(),
    savedBuses.update(() => []), savedTrips.update(() => []), savedPlaces.update(() => []), savedGates.update(() => []),
    recentPlaces.clear().then(() => true), recentStops.clear().then(() => true),
  ]);
  return done.every(Boolean);
}
