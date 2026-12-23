import type { Fix } from '@transport/shared';
import type { LocationObject } from 'expo-location';

export type LocationState = 'unknown' | 'ask' | 'granted' | 'denied' | 'imprecise';

/** A worse fix than this means only an approximate position is shared (iOS Precise Location off). */
const IMPRECISE_M = 1000;

export function permissionState(
  p: { status: string; canAskAgain: boolean } | null,
  lastAccuracy: number | null,
): LocationState {
  if (!p) return 'unknown';
  if (p.status === 'granted') return lastAccuracy !== null && lastAccuracy > IMPRECISE_M ? 'imprecise' : 'granted';
  return p.status !== 'denied' && p.canAskAgain ? 'ask' : 'denied';
}

export function toFix({ coords, timestamp }: LocationObject): Fix {
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    accuracy: coords.accuracy ?? Infinity,
    speed: coords.speed === null || coords.speed < 0 ? null : coords.speed,
    at: timestamp,
  };
}
