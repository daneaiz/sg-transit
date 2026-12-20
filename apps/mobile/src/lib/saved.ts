import { findStop } from '@transport/shared';
import type { BusStop } from '@transport/shared';

export type SavedEntry = { code: string; stop?: BusStop };

/** Saved codes in saved order; codes no longer in stops.json keep stop undefined. */
export function savedEntries(codes: string[], stops: BusStop[]): SavedEntry[] {
  return codes.map((code) => ({ code, stop: findStop(stops, code) }));
}
