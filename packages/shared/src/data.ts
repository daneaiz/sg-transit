import stopsJson from "../data/stops.json";
import stopServicesJson from "../data/stop-services.json";
import stationsJson from "../data/stations.json";
import routesJson from "../data/routes.json";
import type { BusRoutes, BusStop, Station, StopServices } from "./types";

export const stops: BusStop[] = stopsJson as BusStop[];
/** The MRT and LRT stations a trip can call at, named as trip plans name them. */
export const stations: Station[] = stationsJson as Station[];
/** The route of every bus service. */
export const busRoutes: BusRoutes = routesJson as BusRoutes;
export const stopServices: StopServices = stopServicesJson as StopServices;
