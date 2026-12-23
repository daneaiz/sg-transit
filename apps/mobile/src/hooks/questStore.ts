import {
  applyLeg, closeTrip, emptyCollection, startTrip, tripStep,
  type ActiveTrip, type Collection, type TripEffect, type TripEvent, type TripLogEntry, type TripPlan,
} from '@transport/shared';
import { resultRows, type ResultRow } from '../lib/rideView';
import type { KeyValueStorage } from './favouritesStore';

const COLLECTION_KEY = 'quest.collection.v1';
const TRIP_KEY = 'quest.activeTrip.v1';

/** What the trip just closed earned. newBadges: ids of the badges this close earned. */
export type TripResultData = { entry: TripLogEntry; rows: ResultRow[]; newBadges: string[] };

/** The stored object, or null if the value is missing, corrupt or another version. */
function parse<T extends { version: 1 }>(raw: string | null): T | null {
  try {
    const value = JSON.parse(raw ?? 'null') as T | null;
    return value?.version === 1 ? value : null;
  } catch {
    return null;
  }
}

/** Collection and active trip. Never writes until both reads have succeeded; a failed read is retried on next access. */
export function createQuestStore(storage: KeyValueStorage) {
  let collection = emptyCollection();
  let trip: ActiveTrip | null = null;
  let ready = false;
  let lastResult: TripResultData | null = null; // memory only: gone after a restart
  let loading: Promise<boolean> | undefined;
  let writing: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  function load(): Promise<boolean> {
    if (ready) return Promise.resolve(true);
    loading ??= Promise.all([storage.getItem(COLLECTION_KEY), storage.getItem(TRIP_KEY)]).then(
      ([rawCollection, rawTrip]) => {
        collection = parse<Collection>(rawCollection) ?? emptyCollection();
        trip = parse<ActiveTrip>(rawTrip);
        ready = true;
        loading = undefined;
        emit();
        return true;
      },
      () => {
        loading = undefined; // allow retry
        return false;
      },
    );
    return loading;
  }

  /** Writes both keys, one save at a time. The trip is only written once its points are safely in the collection. */
  function save(): Promise<void> {
    const c = JSON.stringify(collection);
    const t = JSON.stringify(trip);
    writing = writing.then(async () => {
      try {
        await storage.setItem(COLLECTION_KEY, c);
        await storage.setItem(TRIP_KEY, t);
      } catch {
        // keep in-memory state; the next save retries the write
      }
    });
    return writing;
  }

  async function start(plan: TripPlan, to: string, now: number): Promise<void> {
    if (!(await load()) || trip) return;
    trip = startTrip(plan, to, now, collection);
    lastResult = null;
    emit();
    await save();
  }

  async function dispatch(e: TripEvent): Promise<TripEffect[]> {
    if (!(await load()) || !trip) return [];
    // Legs finished by earlier events: their awards are on the trip.
    const earlier = trip.legs.flatMap((l): TripEffect[] => (l.award ? [{ type: 'leg', award: l.award }] : []));
    const step = tripStep(trip, e);
    trip = step.trip;
    for (const effect of step.effects) {
      if (effect.type === 'leg') collection = applyLeg(collection, effect.award);
      if (effect.type === 'close') {
        const had = collection.badges;
        collection = closeTrip(collection, effect.entry, effect.finishBonus);
        lastResult = {
          entry: effect.entry,
          rows: resultRows([...earlier, ...step.effects]),
          newBadges: collection.badges.filter((id) => !had.includes(id)),
        };
      }
    }
    emit();
    await save();
    return step.effects;
  }

  return {
    load,
    isReady: () => ready,
    getCollection: () => collection,
    getTrip: () => trip,
    getLastResult: () => lastResult,
    dismissResult() {
      lastResult = null;
      emit();
    },
    start,
    dispatch,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
