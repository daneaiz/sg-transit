import { mergeServices, stopServices } from '@transport/shared';
import { nextBusPlace, timesGrey, timesMissing } from '../lib/stopView';
import { FOLLOW_POLL_MS, useArrivals } from './useArrivals';
import { useNotice } from './useNotice';
import { useNow } from './useNow';

/** One service's buses at a stop, and where the next one is. Without a service it does nothing. */
export function useNextBus(stop: string, service: string | undefined, destination?: string) {
  const { data, error, lastSuccess } = useArrivals(service === undefined ? undefined : stop, FOLLOW_POLL_MS);
  const now = useNow();
  const missing = timesMissing({ data, error }, stopServices[stop], now, useNotice(now)?.on ?? false);
  const rows = data ? mergeServices(data.services, stopServices[stop]).filter((r) => r.service === service) : [];
  const row = rows.find((r) => r.destination === destination) ?? rows[0];
  const stale = timesGrey(now, lastSuccess, error);
  return { row, now, stale, missing, loading: !data && !error, error, place: row && !stale ? nextBusPlace(row, now) : null };
}
