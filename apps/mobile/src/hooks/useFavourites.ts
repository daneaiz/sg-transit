import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { createFavouritesStore } from './favouritesStore';

const store = createFavouritesStore(AsyncStorage);

export function useFavourites() {
  const [codes, setCodes] = useState<string[]>(store.getCodes());
  useEffect(() => {
    const unsub = store.subscribe(setCodes);
    void store.load();
    setCodes(store.getCodes());
    return unsub;
  }, []);

  const toggle = useCallback((code: string) => void store.toggle(code), []);
  const isSaved = useCallback((code: string) => codes.includes(code), [codes]);
  return { codes, isSaved, toggle };
}
