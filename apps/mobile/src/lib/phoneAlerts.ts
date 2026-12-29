import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { inExpoGo } from './expoGo';

// The phone's own notifications. Expo Go cannot take any from a server, and a browser works another way.

export const canAlert = Platform.OS !== 'web' && !inExpoGo;

/** Only when canAlert. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const notifications = () => require('expo-notifications') as typeof import('expo-notifications');

/** Whether the rider lets the app tell them things. ask: ask them, if they have not been before. */
export async function mayAlert(ask: boolean): Promise<boolean> {
  const { getPermissionsAsync, requestPermissionsAsync, setNotificationChannelAsync, AndroidImportance } = notifications();
  // Android asks only once there is one.
  if (Platform.OS === 'android') await setNotificationChannelAsync('default', { name: 'Bus alerts', importance: AndroidImportance.HIGH });
  const now = await getPermissionsAsync();
  if (now.granted || !ask || !now.canAskAgain) return now.granted;
  return (await requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

/** Where the server can reach this app on this phone. */
export async function phoneAddress(): Promise<string> {
  const projectId = (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
  return (await notifications().getExpoPushTokenAsync({ projectId })).data;
}
