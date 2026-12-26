import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArrivalsResponse } from '@transport/shared';
import { api } from '../api';
import { useAppActive } from './useAppActive';
import { useShown } from './useShown';

const POLL_MS = 30_000;

/** Live arrivals at a stop, refreshed while on screen. Without a code it does nothing. */
export function useArrivals(code: string | undefined) {
  const [data, setData] = useState<ArrivalsResponse>();
  const [error, setError] = useState<Error>();
  const [lastSuccess, setLastSuccess] = useState<number>();
  const [focused, setFocused] = useState(false);
  const active = useAppActive();
  const shown = useShown();
  const seq = useRef(0);
  const inFlight = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const refresh = useCallback(async () => {
    if (!code) return;
    const mine = ++seq.current;
    inFlight.current = true;
    try {
      const res = await api.arrivals(code);
      if (mine !== seq.current) return;
      setData(res);
      setError(undefined);
      setLastSuccess(Date.now());
    } catch (e) {
      if (mine !== seq.current) return;
      setError(e instanceof Error ? e : new Error(String(e))); // keep last data
    } finally {
      if (mine === seq.current) inFlight.current = false;
    }
  }, [code]);

  useEffect(() => {
    setData(undefined);
    setError(undefined);
    setLastSuccess(undefined);
  }, [code]);

  useEffect(() => {
    if (!focused || !active || !shown) return;
    void refresh();
    const id = setInterval(() => {
      if (!inFlight.current) void refresh(); // skip tick while a request is pending
    }, POLL_MS);
    return () => clearInterval(id);
  }, [focused, active, shown, refresh]);

  return { data, error, lastSuccess, refresh };
}
