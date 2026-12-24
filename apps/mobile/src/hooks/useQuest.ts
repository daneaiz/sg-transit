import AsyncStorage from '@react-native-async-storage/async-storage';
import type { TripEvent, TripPlan } from '@transport/shared';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { twoPulses } from '../lib/haptics';
import { createQuestStore } from './questStore';

const TOAST_MS = 1600;

export const questStore = createQuestStore(AsyncStorage);

export function useQuest() {
  const ready = useSyncExternalStore(questStore.subscribe, questStore.isReady);
  const collection = useSyncExternalStore(questStore.subscribe, questStore.getCollection);
  const trip = useSyncExternalStore(questStore.subscribe, questStore.getTrip);
  const lastResult = useSyncExternalStore(questStore.subscribe, questStore.getLastResult);
  const [lastToast, setLastToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    void questStore.load();
    return () => clearTimeout(timer.current);
  }, []);

  const start = useCallback((plan: TripPlan, to: string, now: number) => questStore.start(plan, to, now), []);
  const startSample = useCallback((now: number) => questStore.startSample(now), []);
  const dispatch = useCallback(async (e: TripEvent) => {
    const effects = await questStore.dispatch(e);
    const toast = effects.flatMap((f) => (f.type === 'toast' ? [f.text] : [])).pop();
    if (toast) {
      clearTimeout(timer.current);
      setLastToast(toast);
      // A trip that ends here goes straight to its result, which has pulses of its own.
      if (!effects.some((f) => f.type === 'close')) twoPulses();
      timer.current = setTimeout(() => setLastToast(null), TOAST_MS);
    }
    return effects;
  }, []);

  return { ready, collection, trip, start, startSample, dispatch, lastToast, lastResult, dismissResult: questStore.dismissResult };
}
