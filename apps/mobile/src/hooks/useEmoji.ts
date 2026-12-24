import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { createEmojiStore } from '../lib/emoji';

const store = createEmojiStore(AsyncStorage);

export const chooseEmoji = (emoji: string) => void store.choose(emoji);

/** The emoji the rider goes by. */
export function useEmoji(): string {
  useEffect(() => void store.load(), []);
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
