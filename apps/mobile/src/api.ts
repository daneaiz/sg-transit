import type {
  AlertsResponse,
  ArrivalsResponse,
  PlaceResult,
  Point,
  TripPlan,
  TripPlansResponse,
} from '@transport/shared';

// Read lazily so a missing value shows up as a normal error state, not an import-time crash.
function baseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url) throw new Error('EXPO_PUBLIC_API_URL is not set');
  return url.replace(/\/+$/, '');
}

const TIMEOUT_MS = 10_000;

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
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
  tripPlans: async (from: Point, to: Point): Promise<TripPlan[]> =>
    (await get<TripPlansResponse>(`/api/onemap/trip?from=${from.lat},${from.lng}&to=${to.lat},${to.lng}`)).plans,
};
