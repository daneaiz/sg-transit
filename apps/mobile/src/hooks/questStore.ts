import {
  applyLeg, catchUp, closeTrip, emptyCollection, levelOf, startTrip, tripStep,
  type ActiveTrip, type Collection, type Point, type TripEffect, type TripEvent, type TripLogEntry, type TripPlan,
} from '@transport/shared';
import { resultFacts, riddenParts, rideTotals, type ResultFacts, type RideTotals } from '../lib/rideView';
import { SAMPLE_PLAN } from '../lib/samplePlan';
import type { KeyValueStorage } from './favouritesStore';

const COLLECTION_KEY = 'quest.collection.v1';
const TRIP_KEY = 'quest.activeTrip.v1';
/** Where a saved value this version cannot read is copied before it is first written over. */
const BACKUP_KEYS: Record<string, string> = {
  [COLLECTION_KEY]: 'quest.collection.backup',
  [TRIP_KEY]: 'quest.activeTrip.backup',
};

/**
 * What the trip just closed earned. newBadges: the keys of the badge levels this close earned.
 * ridden: the parts of the trip ridden, for the map. level: the new level, when this trip reached one.
 * end: where the plan led to.
 * sample: a sample trip, whose earnings were shown but never saved. plan and totals: how it was planned, and what came of it.
 */
export type TripResultData = {
  entry: TripLogEntry; facts: ResultFacts; ridden: ReturnType<typeof riddenParts>; newBadges: string[];
  end?: Point; level?: { from: number; to: number }; sample?: true;
  plan: TripPlan; totals: RideTotals;
};

/** The stored object, or null if the value is missing, corrupt or another version. */
function parse<T extends { version: 1 }>(raw: string | null): T | null {
  try {
    const value = JSON.parse(raw ?? 'null') as T | null;
    return value?.version === 1 ? value : null;
  } catch {
    return null;
  }
}

/**
 * Collection and active trip. Never writes until both reads have succeeded; a failed read is retried on next access.
 * collects false: for an app without the game. Trips work the same, but nothing about them is kept once they are over.
 */
export function createQuestStore(storage: KeyValueStorage, { collects = true } = {}) {
  let collection = emptyCollection();
  let trip: ActiveTrip | null = null;
  let ready = false;
  let lastResult: TripResultData | null = null; // memory only: gone after a restart
  let loading: Promise<boolean> | undefined;
  let writing: Promise<void> = Promise.resolve();
  // Unreadable saved values still to back up, by key: kept until their backup is written.
  const backups = new Map<string, string>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  function load(): Promise<boolean> {
    if (ready) return Promise.resolve(true);
    loading ??= Promise.all([storage.getItem(COLLECTION_KEY), storage.getItem(TRIP_KEY)]).then(
      ([rawCollection, rawTrip]) => {
        const c = parse<Collection>(rawCollection);
        trip = parse<ActiveTrip>(rawTrip);
        collection = c ? catchUp(c) : emptyCollection();
        // Something is saved but this version cannot read it (corrupt, or another version): keep a copy.
        if (!c && rawCollection !== null && rawCollection !== 'null') backups.set(COLLECTION_KEY, rawCollection);
        if (!trip && rawTrip !== null && rawTrip !== 'null') backups.set(TRIP_KEY, rawTrip);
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

  /**
   * Writes both keys, one save at a time. The trip is only written once its points are safely in the collection.
   * withCollection false (a sample trip): only the trip is written; the collection key, and its backup, are left alone.
   */
  function save(withCollection = true): Promise<void> {
    const c = JSON.stringify(collection);
    const t = JSON.stringify(trip);
    writing = writing.then(async () => {
      try {
        for (const [key, raw] of backups) {
          if (key === COLLECTION_KEY && !withCollection) continue;
          await storage.setItem(BACKUP_KEYS[key], raw);
          backups.delete(key);
        }
        if (withCollection) await storage.setItem(COLLECTION_KEY, c);
        await storage.setItem(TRIP_KEY, t);
      } catch {
        // keep in-memory state; the next save retries the write
      }
    });
    return writing;
  }

  async function start(plan: TripPlan, to: string, now: number, opts?: { sample?: boolean }): Promise<void> {
    if (!(await load()) || trip) return;
    trip = startTrip(plan, to, now, collection, opts);
    lastResult = null;
    emit();
    await save(collects && !opts?.sample);
  }

  async function dispatch(e: TripEvent): Promise<TripEffect[]> {
    if (!(await load()) || !trip) return [];
    // Legs finished by earlier events: their awards are on the trip.
    const earlier = trip.legs.flatMap((l): TripEffect[] => (l.award ? [{ type: 'leg', award: l.award }] : []));
    // A sample trip shows what it would earn but never changes the collection, nor writes it.
    const sample = trip.sample === true;
    const keeps = collects && !sample;
    const { plan, startedAt } = trip;
    const step = tripStep(trip, e);
    trip = step.trip;
    for (const effect of step.effects) {
      if (effect.type === 'leg' && keeps) collection = applyLeg(collection, effect.award);
      if (effect.type === 'close') {
        const had = collection.badges;
        if (keeps) collection = closeTrip(collection, effect.entry, effect.finishBonus);
        const effects = [...earlier, ...step.effects];
        // The legs' points went in as each one ended.
        const from = levelOf(collection.points - effect.entry.points).level;
        const to = levelOf(collection.points).level;
        const last = plan.legs.at(-1)?.stops.at(-1);
        lastResult = {
          entry: effect.entry,
          facts: resultFacts(effects),
          ridden: riddenParts(plan, effects),
          ...(last && { end: { lat: last.lat, lng: last.lng } }),
          ...(keeps && to > from && { level: { from, to } }),
          newBadges: collection.badges.filter((id) => !had.includes(id)),
          ...(sample && { sample: true as const }),
          plan,
          totals: rideTotals(plan, effect.rode, startedAt, 'now' in e ? e.now : startedAt),
        };
      }
    }
    emit();
    await save(keeps);
    return step.effects;
  }

  /**
   * Erases all progress, and any copies kept of values that could not be read. False, with nothing changed, when a
   * trip is under way or the phone would not save it.
   */
  async function erase(): Promise<boolean> {
    if (!(await load()) || trip) return false;
    const empty = emptyCollection();
    const work = writing.then(async () => {
      await storage.setItem(COLLECTION_KEY, JSON.stringify(empty));
      for (const key of Object.values(BACKUP_KEYS)) {
        if ((await storage.getItem(key)) !== null) await storage.setItem(key, 'null');
      }
    });
    writing = work.catch(() => {});
    try {
      await work;
    } catch {
      return false;
    }
    backups.clear();
    collection = empty;
    lastResult = null;
    emit();
    return true;
  }

  return {
    load,
    erase,
    isReady: () => ready,
    getCollection: () => collection,
    getTrip: () => trip,
    getLastResult: () => lastResult,
    dismissResult() {
      lastResult = null;
      emit();
    },
    start: (plan: TripPlan, to: string, now: number) => start(plan, to, now),
    /** Starts the bundled sample trip, unless a trip is under way. now: the start, real and virtual alike. */
    startSample: (now: number) => start(SAMPLE_PLAN, SAMPLE_PLAN.legs[SAMPLE_PLAN.legs.length - 1].towards, now, { sample: true }),
    dispatch,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
