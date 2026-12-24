import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ServiceRow } from '@transport/shared';
import { isPinned, pinsToToggle } from '../lib/pins';
import { createFavouritesStore } from './favouritesStore';
import { useCodes } from './useFavourites';

const store = createFavouritesStore(AsyncStorage, 'pinned-buses');

/** Every pin, at any stop. */
export const usePinList = () => useCodes(store);

/** The buses pinned at one stop. `rows` are all the services listed there. */
export function usePins(stop: string, rows: ServiceRow[]) {
  const pins = usePinList();
  return {
    pinned: (row: ServiceRow) => isPinned(pins, stop, row, rows),
    togglePin: async (row: ServiceRow) => {
      for (const pin of pinsToToggle(pins, stop, row, rows)) await store.toggle(pin);
    },
  };
}
