import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ServiceRow } from '@transport/shared';
import { isPinned, pinsToToggle } from '../lib/pins';
import { createFavouritesStore } from './favouritesStore';
import { useCodes } from './useFavourites';

export const pinStore = createFavouritesStore(AsyncStorage, 'pinned-buses');

/** Every pin, at any stop. */
export const usePinList = () => useCodes(pinStore);

/** The buses pinned at one stop. `rows` are all the services listed there. */
export function usePins(stop: string, rows: ServiceRow[]) {
  const list = usePinList();
  return {
    pinned: (row: ServiceRow) => isPinned(list, stop, row, rows),
    togglePin: async (row: ServiceRow) => {
      for (const pin of pinsToToggle(list, stop, row, rows)) await pinStore.toggle(pin);
    },
  };
}
