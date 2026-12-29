import { inSingapore, roadBetween } from '@transport/shared';
import type { BusRoutes, BusStop, Point } from '@transport/shared';

type Lines = GeoJSON.Feature<GeoJSON.MultiLineString>;

export function stopsGeoJSON(stops: BusStop[]): GeoJSON.FeatureCollection<GeoJSON.Point, { code: string; name: string }> {
  return {
    type: 'FeatureCollection',
    features: stops.map((s) => ({
      type: 'Feature',
      // GeoJSON order is [lng, lat]
      geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
      properties: { code: s.code, name: s.name },
    })),
  };
}

export function pointsGeoJSON(at: Point[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: at.map((p) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: {},
    })),
  };
}

export function linesGeoJSON(lines: Point[][]): Lines {
  return {
    type: 'Feature',
    geometry: { type: 'MultiLineString', coordinates: lines.map((line) => line.map((p) => [p.lng, p.lat])) },
    properties: {},
  };
}

/** [west, south, east, north] around the points. */
export function boundsOf(points: Point[]): [number, number, number, number] {
  const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** In degrees, about 2.4 km: stops further apart than this have a motorway between them, not a street to draw. */
const LONG_GAP = 0.022;

/** Each pair of stops some bus goes straight between, once whichever way it runs: the streets of the line map. */
export function networkPairs(routes: BusRoutes, stops: BusStop[]): [BusStop, BusStop][] {
  const at = new Map(stops.map((s) => [s.code, s]));
  const pairs = new Map<string, [BusStop, BusStop]>();
  for (const route of Object.values(routes).flat()) {
    for (let i = 1; i < route.stops.length; i++) {
      const [a, b] = [route.stops[i - 1], route.stops[i]].sort().map((code) => at.get(code));
      if (!a || !b || a === b || Math.hypot(a.lat - b.lat, a.lng - b.lng) > LONG_GAP) continue;
      pairs.set(`${a.code}|${b.code}`, [a, b]);
    }
  }
  return [...pairs.values()];
}

/** In degrees, about 5 m: less than a pixel until the real streets come in. */
const SLACK = 0.00005;

/** The line with fewer points, none of those left out further than SLACK from it. */
export function simpler(line: Point[]): Point[] {
  const last = line.length - 1;
  if (last < 2) return line;
  const kept = new Set([0, last]);
  const parts: [number, number][] = [[0, last]];
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [from, to] = part;
    const a = line[from], b = line[to];
    const dx = b.lng - a.lng, dy = b.lat - a.lat;
    const length = dx * dx + dy * dy;
    let far = SLACK * SLACK, at = -1;
    for (let i = from + 1; i < to; i++) {
      const x = line[i].lng - a.lng, y = line[i].lat - a.lat;
      const along = length === 0 ? 0 : Math.max(0, Math.min(1, (x * dx + y * dy) / length));
      const off = (x - along * dx) ** 2 + (y - along * dy) ** 2;
      if (off > far) [far, at] = [off, i];
    }
    if (at < 0) continue;
    kept.add(at);
    parts.push([from, at], [at, to]);
  }
  return line.filter((_, i) => kept.has(i));
}

/**
 * The streets of the line map, along their roads. A stop with no known road, as in an interchange, gets one straight line, to
 * the closest it has a bus to. More would look like streets that are not there.
 */
export function networkLines(routes: BusRoutes, stops: BusStop[]): Point[][] {
  const lines: Point[][] = [];
  const reached = new Set<string>();
  const unknown: { a: BusStop; b: BusStop; gap: number }[] = [];
  for (const [a, b] of networkPairs(routes, stops)) {
    const road = roadBetween(a.code, b.code) ?? roadBetween(b.code, a.code);
    if (road) {
      lines.push(simpler(road));
      reached.add(a.code).add(b.code);
    } else unknown.push({ a, b, gap: Math.hypot(a.lat - b.lat, a.lng - b.lng) });
  }
  for (const { a, b } of unknown.sort((x, y) => x.gap - y.gap)) {
    if (reached.has(a.code) && reached.has(b.code)) continue;
    lines.push([a, b]);
    reached.add(a.code).add(b.code);
  }
  return lines;
}

/** Singapore from Tuas to Changi: [west, south, east, north]. */
export const ISLAND: [number, number, number, number] = [103.6, 1.2, 104.04, 1.48];

/** The island's height on screen, as a share of its width. */
const ISLAND_SHAPE = (ISLAND[3] - ISLAND[1]) / (ISLAND[2] - ISLAND[0]);

/**
 * Padding that shows the island below what covers the map's top, with a third of the spare height above it and the
 * rest below, where the map's buttons are.
 */
export function islandPadding(map: { width: number; height: number }, top: number) {
  const spare = Math.max(0, map.height - top - map.width * ISLAND_SHAPE);
  return { top: top + spare / 3, right: 0, bottom: (spare * 2) / 3, left: 0 };
}

const SG_CENTRE: [number, number] = [103.8198, 1.3521];

export function locateTarget(device: Point | null): { center: [number, number]; zoom: number } {
  if (device && inSingapore(device)) return { center: [device.lng, device.lat], zoom: 16 };
  return { center: SG_CENTRE, zoom: 11 };
}
