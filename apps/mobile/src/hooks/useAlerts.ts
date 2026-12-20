import { useEffect, useState } from 'react';
import type { AlertsResponse } from '@transport/shared';
import { api } from '../api';
import { useAppActive } from './useAppActive';

const POLL_MS = 60_000;

export function useAlerts(): AlertsResponse | undefined {
  const [data, setData] = useState<AlertsResponse>();
  const active = useAppActive();
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const load = () =>
      api.alerts().then(
        (r) => !cancelled && setData(r),
        () => {}, // keep last alerts on failure
      );
    void load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [active]);
  return data;
}
