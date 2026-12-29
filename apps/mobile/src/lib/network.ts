import { busRoutes, stations, stops } from '@transport/shared';
import { linesGeoJSON, networkLines, pointsGeoJSON, stopsGeoJSON } from './mapData';

// The parts of the line map that never change, worked out once.

export const STREETS = linesGeoJSON(networkLines(busRoutes, stops));
export const ALL_STOPS = stopsGeoJSON(stops);
export const ALL_STATIONS = pointsGeoJSON(stations);
