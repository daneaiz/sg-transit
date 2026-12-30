import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TripEvent, TripPlan } from '@transport/shared';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { lightApp } from '../lib/flavour';
import { twoPulses } from '../lib/haptics';
import { createQuestStore } from './questStore';

export const questStore = createQuestStore(AsyncStorage, { collects: !lightApp });

export function useQuest() {
  const ready = useSyncExternalStore(questStore.subscribe, questStore.isReady);
  const collection = useSyncExternalStore(questStore.subscribe, questStore.getCollection);
  const trip = useSyncExternalStore(questStore.subscribe, questStore.getTrip);
  const lastResult = useSyncExternalStore(questStore.subscribe, questStore.getLastResult);
  const [lastToast, setLastToast] = useState<{ text: string } | null>(null);

  useEffect(() => {
    void questStore.load();
  }, []);

  const start = useCallback((plan: TripPlan, to: string, now: number) => questStore.start(plan, to, now), []);
  const startSample = useCallback((now: number) => questStore.startSample(now), []);
  const dispatch = useCallback(async (e: TripEvent) => {
    const effects = await questStore.dispatch(e);
    const toast = effects.flatMap((f) => (f.type === 'toast' ? [f.text] : [])).pop();
    // All of them are about XP.
    if (toast && !lightApp) {
      setLastToast({ text: toast });
      // A trip that ends here goes straight to its result, which has pulses of its own.
      if (!effects.some((f) => f.type === 'close')) twoPulses();
    }
    return effects;
  }, []);

  const clearToast = useCallback(() => setLastToast(null), []);

  return {
    ready, collection, trip, start, startSample, dispatch, lastToast, clearToast, lastResult,
    dismissResult: questStore.dismissResult,
  };
}
