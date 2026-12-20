import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { favouritesReducer } from './favourites';

const KEY = 'favourites';

// Module-level store so every screen sees the same list.
let current: string[] = [];
let loaded: Promise<void> | undefined;
const listeners = new Set<(codes: string[]) => void>();

function load(): Promise<void> {
  loaded ??= AsyncStorage.getItem(KEY).then(
    (raw) => {
      try {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) current = parsed.filter((c): c is string => typeof c === 'string');
      } catch {
        // corrupt value: start empty
      }
      listeners.forEach((l) => l(current));
    },
    () => {},
  );
  return loaded;
}

export function useFavourites() {
  const [codes, setCodes] = useState<string[]>(current);
  useEffect(() => {
    listeners.add(setCodes);
    void load();
    setCodes(current);
    return () => {
      listeners.delete(setCodes);
    };
  }, []);

  const toggle = useCallback((code: string) => {
    void load().then(() => {
      current = favouritesReducer(current, code);
      listeners.forEach((l) => l(current));
      void AsyncStorage.setItem(KEY, JSON.stringify(current));
    });
  }, []);

  const isSaved = useCallback((code: string) => codes.includes(code), [codes]);
  return { codes, isSaved, toggle };
}
