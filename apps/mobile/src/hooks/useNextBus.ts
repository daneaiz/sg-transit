import { useMemo } from 'react';
import { etaLabel, mergeServices, stopServices } from '@transport/shared';
import { nextBusPlace, timesGrey, timesMissing } from '../lib/stopView';
import { FOLLOW_POLL_MS, useArrivals } from './useArrivals';
import { useLeftBus } from './useLeftBus';
import { useNotice } from './useNotice';
import { useNow } from './useNow';

/** One service's buses at a stop, where the next one is, and the one that just left. Without a service it does nothing. */
export function useNextBus(stop: string, service: string | undefined, destination?: string) {
  const { data, error, lastSuccess } = useArrivals(service === undefined ? undefined : stop, FOLLOW_POLL_MS);
  const now = useNow();
  const missing = timesMissing({ data, error }, stopServices[stop], now, useNotice(now)?.on ?? false);
  const rows = data ? mergeServices(data.services, stopServices[stop]).filter((r) => r.service === service) : [];
  const row = rows.find((r) => r.destination === destination) ?? rows[0];
  const stale = timesGrey(now, lastSuccess, error);
  const place = row && !stale ? nextBusPlace(row, now) : null;
  const [lat, lng] = [place?.lat, place?.lng];
  const next = useMemo(() => (lat === undefined || lng === undefined ? null : { lat, lng }), [lat, lng]);
  const first = row?.next.find((b) => etaLabel(b.eta, now) !== null);
  const known = data !== undefined && !stale && !missing;
  const { turn, left } = useLeftBus(stop, service, destination, { eta: first ? Date.parse(first.eta) : null, place: next, at: known ? lastSuccess : undefined });
  return { row, now, stale, missing, loading: !data && !error, error, place, turn, left };
}
