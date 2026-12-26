import stopsJson from "../data/stops.json";
import stopServicesJson from "../data/stop-services.json";
import stationsJson from "../data/stations.json";
import stationExitsJson from "../data/station-exits.json";
import routesJson from "../data/routes.json";
import type { BusRoutes, BusStop, Station, StationExit, StopServices } from "./types";

export const stops: BusStop[] = stopsJson as BusStop[];
/** The MRT and LRT stations a trip can call at, named as trip plans name them. */
export const stations: Station[] = stationsJson as Station[];
/** The exits of each station, by its name. A few stations have none listed. */
export const stationExits: Record<string, StationExit[]> = stationExitsJson;
/** The route of every bus service. */
export const busRoutes: BusRoutes = routesJson as BusRoutes;
export const stopServices: StopServices = stopServicesJson as StopServices;
