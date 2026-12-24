import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { createFavouritesStore } from './favouritesStore';

const store = createFavouritesStore(AsyncStorage);

/** The codes in a store, kept up to date. */
export function useCodes(from: ReturnType<typeof createFavouritesStore>): string[] {
  const [codes, setCodes] = useState<string[]>(from.getCodes());
  useEffect(() => {
    const unsub = from.subscribe(setCodes);
    void from.load();
    setCodes(from.getCodes());
    return unsub;
  }, [from]);
  return codes;
}

export function useFavourites() {
  const codes = useCodes(store);
  const toggle = useCallback((code: string) => void store.toggle(code), []);
  const add = useCallback((code: string) => void store.add(code), []);
  const isSaved = useCallback((code: string) => codes.includes(code), [codes]);
  return { codes, isSaved, toggle, add };
}
