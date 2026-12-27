import { compareService } from "@transport/shared/services";
import type { AlertsResponse, ArrivalsResponse, Load, NextBus, ServiceArrivals } from "@transport/shared/types";

// Server-only: reads LTA_ACCOUNT_KEY. Never import from client code.
const BASE = "https://datamall2.mytransport.sg/ltaodataservice/";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function datamall(path: string, params?: Record<string, string>): Promise<any> {
  const key = process.env.LTA_ACCOUNT_KEY;
  if (!key) throw new Error("LTA_ACCOUNT_KEY is not set");
  const url = new URL(path, BASE);
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v);
  const res = await fetch(url, { headers: { AccountKey: key, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (res.status !== 200) throw new Error(`DataMall ${path} failed (${res.status})`);
  return res.json();
}

/** DataMall says "0.0" or nothing for a bus it is not tracking. */
function busPlace(b: { Latitude?: string; Longitude?: string }): { lat: number; lng: number } | undefined {
  const lat = Number(b.Latitude), lng = Number(b.Longitude);
  return lat && lng ? { lat, lng } : undefined;
}

const SLOTS = ["NextBus", "NextBus2", "NextBus3"] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normaliseArrivals(raw: any, fetchedAt: string): ArrivalsResponse {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const services: ServiceArrivals[] = (raw?.Services ?? []).map((s: any) => {
    const next: NextBus[] = [];
    let destination: string | undefined;
    for (const slot of SLOTS) {
      const b = s[slot];
      if (!b || !b.EstimatedArrival) continue;
      if (destination === undefined && b.DestinationCode) destination = String(b.DestinationCode);
      next.push({
        eta: b.EstimatedArrival,
        load: b.Load as Load,
        wheelchair: b.Feature === "WAB",
        type: b.Type,
        ...busPlace(b),
      });
    }
    return { service: String(s.ServiceNo), operator: String(s.Operator ?? ""), ...(destination ? { destination } : {}), next };
  });
  services.sort((a, b) => compareService(a.service, b.service));
  return { stop: String(raw?.BusStopCode ?? ""), fetchedAt, services };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normaliseAlerts(raw: any, fetchedAt: string): AlertsResponse {
  // DataMall wraps the payload in `value`; tolerate an object or a one-element array.
  const v = Array.isArray(raw?.value) ? raw.value[0] : raw?.value;
  // Fail closed: an unexpected envelope must not read as "normal service".
  if (!v || typeof v !== "object") throw new Error("DataMall TrainServiceAlerts: unexpected response shape");
  if (v.Status !== 1 && v.Status !== 2) throw new Error(`DataMall TrainServiceAlerts: unexpected Status (${String(v.Status)})`);
  const segments: { Line?: string }[] = v?.AffectedSegments ?? [];
  const lines = [...new Set(segments.map((s) => s.Line).filter((l): l is string => !!l))];
  const message: string = v?.Message?.[0]?.Content ?? "";
  return { status: v?.Status === 2 ? "disrupted" : "normal", lines, message, fetchedAt };
}
