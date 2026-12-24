import stopsJson from "../data/stops.json";
import stopServicesJson from "../data/stop-services.json";
import stationsJson from "../data/stations.json";
import type { BusStop, Station, StopServices } from "./types";

export const stops: BusStop[] = stopsJson as BusStop[];
/** MRT and LRT stations, named as trip plans name them. */
export const stations: Station[] = stationsJson as Station[];
export const stopServices: StopServices = stopServicesJson as StopServices;
