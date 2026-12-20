import type { AlertsResponse, ArrivalsResponse, PlaceResult } from '@transport/shared';

const BASE = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

const TIMEOUT_MS = 10_000;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) {
    let detail = '';
    try {
      detail = ((await res.json()) as { error?: string }).error ?? '';
    } catch {
      // body was not JSON
    }
    throw new Error(detail || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const api = {
  arrivals: (code: string) => get<ArrivalsResponse>(`/api/lta/arrivals?stop=${encodeURIComponent(code)}`),
  alerts: () => get<AlertsResponse>('/api/lta/alerts'),
  searchPlaces: async (q: string) =>
    (await get<{ results: PlaceResult[] }>(`/api/onemap/search?q=${encodeURIComponent(q)}`)).results,
};
