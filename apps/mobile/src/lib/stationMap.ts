import {
  distanceKm, findStop, lineColor, linesOf, stationExits, stations, stops as allStops, type BusStop, type Point, type Station, type StationExit,
} from '@transport/shared';
import { boundsOf } from './mapData';
import { NUMBERS_FROM } from './mapLayers';
import { chipText } from './tripPlanner';

// Stations, their numbers and their exits, as the Explore map draws them.

type Features<P> = GeoJSON.FeatureCollection<GeoJSON.Point, P>;
const at = <P extends GeoJSON.GeoJsonProperties>(p: Point, properties: P): GeoJSON.Feature<GeoJSON.Point, P> =>
  ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties });

export const findStation = (name: string): Station | undefined => stations.find((s) => s.name === name);
export const exitsOf = (name: string): StationExit[] => stationExits[name] ?? [];

/** Every stop, and whether it is collected. */
export const stopDots = (stops: BusStop[], lit: Set<string>): Features<{ code: string; lit: boolean }> =>
  ({ type: 'FeatureCollection', features: stops.map((s) => at(s, { code: s.code, lit: lit.has(s.code) })) });

/** Every station, and whether it is collected. `station` is its name, and `name` what the map calls it. */
export const stationDots = (lit: Set<string>): Features<{ station: string; name: string; numbered: boolean; lit: boolean }> => ({
  type: 'FeatureCollection',
  features: stations.map((s) => at(s, { station: s.name, name: `${s.name} Stn`, numbered: s.codes.length > 0, lit: lit.has(s.name) })),
});

/** One plate for each number of each station. slot: how many half plates to the side of the station it goes. */
export const stationNumbers = (list: Station[]): Features<{ station: string; code: string; line: string; ink: string; slot: number }> => ({
  type: 'FeatureCollection',
  features: list.flatMap((s) => s.codes.map((code, i) => at(s, {
    station: s.name, code, line: (linesOf(code)[0] ?? 'LRT').toLowerCase(), ink: chipText(lineColor(code)), slot: 2 * i - (s.codes.length - 1),
  }))),
});

/** Exits as dots, of one station or of every station. */
export const exitDots = (names: string[]): Features<{ station: string; code: string }> => ({
  type: 'FeatureCollection', features: names.flatMap((station) => exitsOf(station).map((e) => at(e, { station, code: e.code }))),
});

/** Further from a station than this, which of its exits is closest means nothing. */
const WALKABLE_KM = 2;

/** A station's exits, the closest first with how far each is. In their own order when the rider is far off, or not found. */
export function exitsFrom(name: string, me: Point | null | undefined): (StationExit & { km?: number })[] {
  const exits = exitsOf(name);
  const station = findStation(name);
  if (!me || !station || distanceKm(me, station) > WALKABLE_KM) return exits;
  return exits.map((e) => ({ ...e, km: distanceKm(me, e) })).sort((a, b) => a.km - b.km);
}

/** Close enough to a station to be shown on the map with its exits. */
const BESIDE_KM = 0.5;
/** In degrees, about 65 m: a station with one exit still has its streets around it. */
const AROUND = 0.0006;

/** What to show of a picked station: all its exits, and the rider if they are close by. */
export function stationBounds(station: Station, me: Point | null | undefined): [number, number, number, number] {
  const corners = [-AROUND, AROUND].map((d) => ({ lat: station.lat + d, lng: station.lng + d }));
  const near = me && distanceKm(me, station) <= BESIDE_KM ? [me] : [];
  return boundsOf([...corners, ...exitsOf(station.name), ...near]);
}

/** A stop, by its code, or a station, by its name. */
export type Picked = { stop: string } | { station: string } | null;

export const pickedPoint = (picked: Picked): Point | undefined =>
  (picked === null ? undefined : 'stop' in picked ? findStop(allStops, picked.stop) : findStation(picked.station));

/** Further off than this, over the sea or the border, nothing is close. */
const REACH_KM = 3;

/** The stop or station closest to a spot. Only stations with the map so far out that it leaves out the stops. */
export function closestPicked(at: Point, zoom: number): Picked {
  let best: Picked = null;
  let least = REACH_KM;
  const see = (p: Point, picked: Picked) => {
    const km = distanceKm(at, p);
    if (km >= least) return;
    least = km;
    best = picked;
  };
  for (const s of stations) see(s, { station: s.name });
  if (zoom >= NUMBERS_FROM) for (const s of allStops) see(s, { stop: s.code });
  return best;
}

/** Of the things under a finger, the one closest to where it came down. */
export function closestTo<F extends GeoJSON.Feature>(features: F[], [lng, lat]: [number, number]): F | undefined {
  const far = (f: F) => {
    if (f.geometry.type !== 'Point') return Infinity;
    const [x, y] = f.geometry.coordinates;
    return Math.hypot(x - lng, y - lat);
  };
  return features.reduce<F | undefined>((best, f) => (!best || far(f) < far(best) ? f : best), undefined);
}
