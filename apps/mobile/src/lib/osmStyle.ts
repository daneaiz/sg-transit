import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { stations, theme, type MapColors } from '@transport/shared';

// OpenStreetMap in the app's own colours, for every map. LTA's and OneMap's stops, stations and exits are only ever drawn over
// it: never merge OpenStreetMap data into ours, or its licence asks for the result to be shared.

/** OpenFreeMap, which serves the map, does not need naming here: Settings does. */
export const OSM_ATTRIBUTION = '© OpenMapTiles © OpenStreetMap';

/** The map's own pieces, as vector tiles. */
export const OSM_TILES = 'https://tiles.openfreemap.org/planet';

export type MapMode = 'light' | 'dark';
export const mapColors = (mode: MapMode): MapColors => (mode === 'dark' ? theme.mapDark : theme.map);

const GROUND = {
  light: {
    sea: '#c4d7e2', grass: '#d5e3d8', park: '#cbdccf', building: '#d9e1e6', buildingEdge: '#ccd6dc', roadEdge: '#cdd8de',
    path: '#f6f8f9', rail: '#b4c1ca', halo: '#eef2f4', seaName: '#5b7f95', landmark: '#2f4260', quiet: '#8494a3',
  },
  dark: {
    sea: '#0a121d', grass: '#172c30', park: '#162a2c', building: '#1b2a3e', buildingEdge: '#24364d', roadEdge: '#0f1928',
    path: '#26384e', rail: '#40546c', halo: '#0f1928', seaName: '#5f7f97', landmark: '#c6d2dc', quiet: '#6d8095',
  },
};

/** For names that should not stand out. */
export const quietInk = (mode: MapMode): string => GROUND[mode].quiet;

type Layer = StyleSpecification['layers'][number];
type Widths = [zoom: number, width: number][];

const width = (stops: Widths, extra = 0): any =>
  ['interpolate', ['exponential', 1.5], ['zoom'], ...stops.flatMap(([zoom, w]) => [zoom, w + extra])];
const byZoom = (...stops: number[]): any => ['interpolate', ['linear'], ['zoom'], ...stops];
const oneOf = (...classes: string[]): any => ['match', ['get', 'class'], classes, true, false];
const NAME: any = ['to-string', ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]];

/** Until here the island is drawn as our own bus lines, and real streets come in as those fade. */
export const STREETS_FROM = 12.3;
export const STREETS_FULL = 13.2;

const ROADS: { id: string; classes: string[]; from: number; widths: Widths }[] = [
  { id: 'minor', classes: ['minor', 'service'], from: 13, widths: [[13, 1], [15, 4], [17, 12]] },
  { id: 'middle', classes: ['tertiary', 'secondary'], from: 12, widths: [[12, 1.2], [13, 2.2], [15, 7], [17, 18]] },
  { id: 'main', classes: ['primary', 'trunk'], from: 12, widths: [[12, 2], [13, 3], [15, 9], [17, 22]] },
  { id: 'motorway', classes: ['motorway'], from: 12, widths: [[12, 2.6], [13, 3.6], [15, 10], [17, 24]] },
];

/** Buildings people find their way by, then those that only show close up. OpenStreetMap has no names of homes or offices here. */
const LANDMARKS = ['mall', 'hospital', 'school', 'college', 'university', 'community_centre', 'library', 'museum', 'stadium', 'attraction', 'zoo', 'theme_park'];
const MORE_LANDMARKS = ['hotel', 'food_court', 'marketplace', 'sports_centre', 'police', 'fire_station'];
export const LANDMARKS_FROM = 14.6;
const MORE_FROM = 16;

type Options = {
  /** How far in the station names go, for a map that draws its own from there. */
  stationNamesUntil?: number;
  /** Names malls, schools and the like. */
  buildings?: boolean;
  /** Dims the names of areas, stations and roads, for a map whose own route and stops should stand out. */
  quiet?: boolean;
  /** Stations the map has signs of its own for, so that they are not named twice. */
  without?: string[];
};

export function osmStyle(mode: MapMode, { stationNamesUntil = 24, buildings = false, quiet = false, without = [] }: Options = {}): StyleSpecification {
  const m = mapColors(mode);
  const g = GROUND[mode];
  const names = quiet ? g.quiet : m.ink;
  const osm = { source: 'osm' } as const;
  const roadLines = (edge: boolean) => ROADS.map((r): Layer => ({
    id: `road-${r.id}${edge ? '-edge' : ''}`,
    type: 'line', ...osm, 'source-layer': 'transportation', minzoom: edge ? 13 : r.from, filter: oneOf(...r.classes),
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': edge ? g.roadEdge : m.road, 'line-width': width(r.widths, edge ? 2 : 0),
      'line-opacity': byZoom(STREETS_FROM, 0, STREETS_FULL, 1),
    },
  }));
  const landmarks = (id: string, minzoom: number, which: any): Layer => ({
    id, type: 'symbol', ...osm, 'source-layer': 'poi', minzoom, filter: ['all', ['has', 'name'], which],
    layout: {
      'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': byZoom(14.6, 10.5, 17, 12), 'text-max-width': 8, 'text-padding': 6,
      // The better known of two that are close.
      'symbol-sort-key': ['to-number', ['get', 'rank'], 999],
    },
    paint: { 'text-color': g.landmark, 'text-halo-color': g.halo, 'text-halo-width': 1.5 },
  });
  const kind = (...subclasses: string[]) => ['match', ['get', 'subclass'], subclasses, true, false];
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      osm: { type: 'vector', url: OSM_TILES },
      'station-names': {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: stations.filter((s) => !without.includes(s.name)).map((s) => ({
            type: 'Feature', properties: { name: `${s.name} Stn` }, geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
          })),
        },
      },
    },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': m.ground } },
      { id: 'grass', type: 'fill', ...osm, 'source-layer': 'landcover', filter: oneOf('wood', 'grass'), paint: { 'fill-color': g.grass } },
      { id: 'park', type: 'fill', ...osm, 'source-layer': 'park', paint: { 'fill-color': g.park } },
      { id: 'sea', type: 'fill', ...osm, 'source-layer': 'water', paint: { 'fill-color': g.sea } },
      {
        id: 'canal', type: 'line', ...osm, 'source-layer': 'waterway', minzoom: 12,
        paint: { 'line-color': g.sea, 'line-width': width([[12, 1], [16, 5]]) },
      },
      {
        id: 'building', type: 'fill', ...osm, 'source-layer': 'building', minzoom: 14,
        paint: { 'fill-color': g.building, 'fill-outline-color': g.buildingEdge, 'fill-opacity': byZoom(14, 0, 15, 1) },
      },
      {
        id: 'path', type: 'line', ...osm, 'source-layer': 'transportation', minzoom: 15, filter: oneOf('path'),
        paint: { 'line-color': g.path, 'line-width': width([[15, 1], [17, 3]]) },
      },
      ...roadLines(true),
      ...roadLines(false),
      {
        id: 'rail', type: 'line', ...osm, 'source-layer': 'transportation', minzoom: 12.5,
        filter: ['all', oneOf('rail', 'transit'), ['!=', ['get', 'brunnel'], 'tunnel']],
        paint: { 'line-color': g.rail, 'line-width': 1.5, 'line-dasharray': [4, 2] },
      },
      {
        // Unit numbers are longer, and only clutter the streets.
        id: 'block', type: 'symbol', ...osm, 'source-layer': 'housenumber', minzoom: 15.5,
        filter: ['<=', ['length', ['to-string', ['get', 'housenumber']]], 4],
        layout: { 'text-field': ['to-string', ['get', 'housenumber']], 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-padding': 4 },
        paint: { 'text-color': m.walk, 'text-halo-color': g.building, 'text-halo-width': 1 },
      },
      {
        id: 'road-name', type: 'symbol', ...osm, 'source-layer': 'transportation_name', minzoom: 13.5,
        filter: oneOf('primary', 'secondary', 'tertiary', 'trunk', 'minor', 'motorway'),
        layout: {
          'symbol-placement': 'line', 'symbol-spacing': 320, 'text-field': NAME, 'text-font': ['Noto Sans Regular'],
          'text-size': byZoom(14, 11, 17, 14),
        },
        paint: { 'text-color': quiet ? g.quiet : m.walk, 'text-halo-color': g.halo, 'text-halo-width': 1.4 },
      },
      ...(buildings ? [
        landmarks('more-landmarks', MORE_FROM, ['any', oneOf('place_of_worship'), kind(...MORE_LANDMARKS)]),
        landmarks('landmarks', LANDMARKS_FROM, kind(...LANDMARKS)),
      ] : []),
      {
        id: 'sea-name', type: 'symbol', ...osm, 'source-layer': 'water_name', minzoom: 12,
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Italic'], 'text-size': 12 },
        paint: { 'text-color': g.seaName, 'text-halo-color': g.sea, 'text-halo-width': 1 },
      },
      {
        id: 'place', type: 'symbol', ...osm, 'source-layer': 'place', minzoom: 13, maxzoom: 16,
        filter: oneOf('town', 'village', 'suburb', 'quarter', 'neighbourhood'),
        layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': byZoom(13, 12, 15, 14), 'text-max-width': 7 },
        paint: { 'text-color': names, 'text-halo-color': g.halo, 'text-halo-width': 1.6 },
      },
      {
        id: 'station-name', type: 'symbol', source: 'station-names', minzoom: 13, maxzoom: stationNamesUntil,
        layout: {
          'text-field': ['to-string', ['get', 'name']], 'text-font': ['Noto Sans Bold'], 'text-size': 13,
          'text-anchor': 'bottom', 'text-offset': [0, -1],
        },
        paint: { 'text-color': names, 'text-halo-color': g.halo, 'text-halo-width': 1.8 },
      },
    ],
  };
}
