import {
  applyLeg, closeTrip, emptyCollection, startTrip, tripStep,
  type ActiveTrip, type Collection, type TripEffect, type TripEvent, type TripPlan,
} from '@transport/shared';
import type { KeyValueStorage } from './favouritesStore';

const COLLECTION_KEY = 'quest.collection.v1';
const TRIP_KEY = 'quest.activeTrip.v1';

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
    emit();
    await save();
  }

  async function dispatch(e: TripEvent): Promise<TripEffect[]> {
    if (!(await load()) || !trip) return [];
    const step = tripStep(trip, e);
    trip = step.trip;
    for (const effect of step.effects) {
      if (effect.type === 'leg') collection = applyLeg(collection, effect.award);
      if (effect.type === 'close') collection = closeTrip(collection, effect.entry, effect.finishBonus);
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
