import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ArrivalsResponse } from '@transport/shared';
import { api } from '../api';
import { useAppActive } from './useAppActive';

const POLL_MS = 30_000;

export function useArrivals(code: string) {
  const [data, setData] = useState<ArrivalsResponse>();
  const [error, setError] = useState<Error>();
  const [lastSuccess, setLastSuccess] = useState<number>();
  const [focused, setFocused] = useState(false);
  const active = useAppActive();
  const seq = useRef(0);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const res = await api.arrivals(code);
      if (mine !== seq.current) return;
      setData(res);
      setError(undefined);
      setLastSuccess(Date.now());
    } catch (e) {
      if (mine !== seq.current) return;
      setError(e instanceof Error ? e : new Error(String(e))); // keep last data
    }
  }, [code]);

  useEffect(() => {
    setData(undefined);
    setError(undefined);
    setLastSuccess(undefined);
  }, [code]);

  useEffect(() => {
    if (!focused || !active) return;
    void refresh();
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [focused, active, refresh]);

  return { data, error, lastSuccess, refresh };
}
