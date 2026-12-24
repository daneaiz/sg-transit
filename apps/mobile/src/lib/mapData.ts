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
 * Padding that puts the island right below what covers the map's top, not midway down: the tiles end a little
 * north of it, and that edge then stays covered.
 */
export function islandPadding(map: { width: number; height: number }, top: number) {
  return { top, right: 0, bottom: Math.max(0, map.height - top - map.width * ISLAND_SHAPE), left: 0 };
}

/** For the quest map. The sea colour is the Night tiles' own, for where there are none. */
export const QUEST_COLORS = { sea: '#023754', unlit: '#b8b9c1' } as const;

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
