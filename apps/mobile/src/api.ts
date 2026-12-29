import type {
  AlertsResponse,
  ArrivalsResponse,
  BusAlertRequest,
  NoticesResponse,
  PlaceResult,
  Point,
  StreetWalk,
  TripPlansResponse,
} from '@transport/shared';

// Read lazily so a missing value shows up as a normal error state, not an import-time crash.
function baseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url) throw new Error('EXPO_PUBLIC_API_URL is not set');
  return url.replace(/\/+$/, '');
}

const TIMEOUT_MS = 10_000;
/** At night, finding out that nothing runs takes a while. */
const TRIP_TIMEOUT_MS = 20_000;

/** "lat,lng" to 4 decimals (about 11 m), so nearby requests share the server's cache. */
const place = (p: Point) => `${Number(p.lat.toFixed(4))},${Number(p.lng.toFixed(4))}`;

/** The server was reached, but could not answer. Anything else thrown means it was not reached. */
export class ServerError extends Error {}

async function get<T>(path: string, timeout = TIMEOUT_MS, init?: RequestInit): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, { ...init, signal: AbortSignal.timeout(timeout) });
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
  tripPlans: (from: Point, to: Point) =>
    get<TripPlansResponse>(`/api/onemap/trip?from=${place(from)}&to=${place(to)}`, TRIP_TIMEOUT_MS),
  walk: (from: Point, to: Point) => get<StreetWalk>(`/api/onemap/walk?from=${place(from)}&to=${place(to)}`),
  /** Has the server watch a bus and tell the phone. Returns an id, for the two below. */
  askBusAlert: async (alert: BusAlertRequest) =>
    (await get<{ id: string }>('/api/bus-alert', TIMEOUT_MS, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(alert) })).id,
  busAlertOn: async (id: string) => (await get<{ on: boolean }>(`/api/bus-alert/${encodeURIComponent(id)}`)).on,
  stopBusAlert: (id: string) => get<{ on: boolean }>(`/api/bus-alert/${encodeURIComponent(id)}`, TIMEOUT_MS, { method: 'DELETE' }),
};
