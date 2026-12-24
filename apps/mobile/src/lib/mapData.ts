import { inSingapore } from '@transport/shared';
import type { BusStop, Point } from '@transport/shared';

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

/** For the quest map. Sea and land are the Night tiles' own colours, for where there are none. */
export const QUEST_COLORS = { sea: '#023754', land: '#19282f', unlit: '#b8b9c1' } as const;

// The tiles stop in a straight line across Johor. This carries its land on north, so the map can fill the top of the
// screen. Along that line it meets the tiles' own coast, and the river mouth in the east narrows to a point.
const TILES_END = 1.494;

export const JOHOR_LAND: GeoJSON.Feature<GeoJSON.Polygon> = {
  type: 'Feature',
  geometry: {
    type: 'Polygon',
    coordinates: [[
      [103.5818, TILES_END], [104.0072, TILES_END], [104.012, 1.515], [104.026, 1.545], [104.041, 1.518],
      [104.0598, TILES_END], [104.1655, TILES_END], [104.3, 1.6], [104.3, 2.5], [103.3, 2.5], [103.3, 1.62],
      [103.5818, TILES_END],
    ]],
  },
  properties: {},
};

export function pointsGeoJSON(at: Point[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: at.map((p) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: {},
    })),
  };
}

export function oneMapStyle(look: 'Default' | 'Night' = 'Default') {
  return {
    version: 8 as const,
    sources: {
      onemap: {
        type: 'raster' as const,
        tiles: [`https://www.onemap.gov.sg/maps/tiles/${look}/{z}/{x}/{y}.png`],
        tileSize: 256,
        minzoom: 10,
        maxzoom: 19,
        attribution: ONEMAP_ATTRIBUTION,
      },
    },
    layers: [{ id: 'onemap', type: 'raster' as const, source: 'onemap' }],
  };
}

const SG_CENTRE: [number, number] = [103.8198, 1.3521];

export function locateTarget(device: Point | null): { center: [number, number]; zoom: number } {
  if (device && inSingapore(device)) return { center: [device.lng, device.lat], zoom: 16 };
  return { center: SG_CENTRE, zoom: 11 };
}
