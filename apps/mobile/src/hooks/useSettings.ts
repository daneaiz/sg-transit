import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { allowHaptics } from '../lib/haptics';
import { createSettingsStore, type Settings } from '../lib/settings';
import { allowSounds } from '../lib/sounds';

const store = createSettingsStore(AsyncStorage);

let applied: Settings['look'] = 'phone';
store.subscribe(() => {
  const { look, vibration, sounds, loudness } = store.get();
  allowHaptics(vibration);
  if (store.isReady()) allowSounds(sounds, loudness);
  // The phone's own parts, such as the keyboard and alerts, follow too. A browser has no such switch.
  if (look !== applied && Platform.OS !== 'web') Appearance.setColorScheme(look === 'phone' ? 'auto' : look);
  applied = look;
});
void store.load();

export const changeSettings = (next: Partial<Settings>) => void store.change(next);

export const useSettings = (): Settings => useSyncExternalStore(store.subscribe, store.get, store.get);

export const useSettingsReady = (): boolean => useSyncExternalStore(store.subscribe, store.isReady, store.isReady);

/** Light or dark: the rider's choice, or else the phone's. */
export function useMode(): 'light' | 'dark' {
  const phone = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { look } = useSettings();
  return look === 'phone' ? phone : look;
}
