import { busRoutes, stations, stops } from '@transport/shared';
import { linesGeoJSON, networkPairs, pointsGeoJSON, stopsGeoJSON } from './mapData';

// The parts of the line map that never change, worked out once.

export const PAIRS = networkPairs(busRoutes, stops);
export const STREETS = linesGeoJSON(PAIRS);
export const ALL_STOPS = stopsGeoJSON(stops);
export const ALL_STATIONS = pointsGeoJSON(stations);
