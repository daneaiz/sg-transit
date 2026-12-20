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

export function oneMapStyle() {
  return {
    version: 8 as const,
    sources: {
      onemap: {
        type: 'raster' as const,
        tiles: ['https://www.onemap.gov.sg/maps/tiles/Default/{z}/{x}/{y}.png'],
        tileSize: 256,
        minzoom: 11,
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
