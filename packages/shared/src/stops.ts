import { distanceKm } from "./geo";
import type { Point } from "./geo";
import type { BusStop } from "./types";

export function inSingapore(p: Point): boolean {
  return p.lat >= 1.1 && p.lat <= 1.5 && p.lng >= 103.5 && p.lng <= 104.2;
}

export function nearestStops(stops: BusStop[], from: Point, n = 10): (BusStop & { km: number })[] {
  return stops
    .map((s) => ({ ...s, km: distanceKm(from, s) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

export function searchStops(stops: BusStop[], query: string, limit = 8): BusStop[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (/^\d{5}$/.test(q)) return stops.filter((s) => s.code === q).slice(0, limit);
  const byName = stops.filter((s) => s.name.toLowerCase().includes(q));
  const byRoad = stops.filter((s) => !byName.includes(s) && s.road.toLowerCase().includes(q));
  return [...byName, ...byRoad].slice(0, limit);
}

export function findStop(stops: BusStop[], code: string): BusStop | undefined {
  return stops.find((s) => s.code === code);
}
