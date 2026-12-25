import type {
  AlertsResponse,
  ArrivalsResponse,
  NoticesResponse,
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

/** "lat,lng" to 4 decimals (about 11 m), so nearby requests share the server's cache. */
const place = (p: Point) => `${Number(p.lat.toFixed(4))},${Number(p.lng.toFixed(4))}`;

/** The server was reached, but could not answer. Anything else thrown means it was not reached. */
export class ServerError extends Error {}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) {
    let detail = '';
    try {
      detail = ((await res.json()) as { error?: string }).error ?? '';
    } catch {
      // body was not JSON
    }
    throw new ServerError(detail || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export const api = {
  arrivals: (code: string) => get<ArrivalsResponse>(`/api/lta/arrivals?stop=${encodeURIComponent(code)}`),
  alerts: () => get<AlertsResponse>('/api/lta/alerts'),
  notices: async () => (await get<NoticesResponse>('/api/notices')).notices,
  searchPlaces: async (q: string) =>
    (await get<{ results: PlaceResult[] }>(`/api/onemap/search?q=${encodeURIComponent(q)}`)).results,
  tripPlans: async (from: Point, to: Point): Promise<TripPlan[]> =>
    (await get<TripPlansResponse>(`/api/onemap/trip?from=${place(from)}&to=${place(to)}`)).plans,
};
