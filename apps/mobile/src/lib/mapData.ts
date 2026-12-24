import { inSingapore, theme } from '@transport/shared';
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

/** The pairs lit: both stops collected. */
export const litPairs = (pairs: [BusStop, BusStop][], lit: Set<string>) =>
  pairs.filter(([a, b]) => lit.has(a.code) && lit.has(b.code));

export const ONEMAP_ATTRIBUTION = '© OneMap © Singapore Land Authority';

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

function oneMapSource(look: string) {
  return {
    type: 'raster' as const,
    tiles: [`https://www.onemap.gov.sg/maps/tiles/${look}/{z}/{x}/{y}.png`],
    tileSize: 256,
    minzoom: 10,
    maxzoom: 19,
    attribution: ONEMAP_ATTRIBUTION,
  };
}

/** Streets and buildings, in grey so that lines and stops stand out. */
export function oneMapStyle() {
  return {
    version: 8 as const,
    sources: { onemap: oneMapSource('Grey') },
    layers: [{ id: 'onemap', type: 'raster' as const, source: 'onemap' }],
  };
}

/** The line map's plain ground. The streets of OneMap come in close up, where straight lines no longer do. */
export function lineMapStyle() {
  return {
    version: 8 as const,
    sources: { onemap: oneMapSource('Grey') },
    layers: [
      { id: 'ground', type: 'background' as const, paint: { 'background-color': theme.map.ground } },
      {
        id: 'onemap', type: 'raster' as const, source: 'onemap', minzoom: 13,
        paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 15, 1] as ['interpolate', ['linear'], ['zoom'], ...number[]] },
      },
    ],
  };
}

const SG_CENTRE: [number, number] = [103.8198, 1.3521];

export function locateTarget(device: Point | null): { center: [number, number]; zoom: number } {
  if (device && inSingapore(device)) return { center: [device.lng, device.lat], zoom: 16 };
  return { center: SG_CENTRE, zoom: 11 };
}
