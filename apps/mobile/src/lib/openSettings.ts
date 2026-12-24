import { Linking, Platform } from 'react-native';

/** The phone's settings for this app. A browser has none. */
export function openSettings() {
  if (Platform.OS !== 'web') void Linking.openSettings();
}
