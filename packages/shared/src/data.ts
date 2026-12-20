import stopsJson from "../data/stops.json";
import stopServicesJson from "../data/stop-services.json";
import type { BusStop, StopServices } from "./types";

export const stops: BusStop[] = stopsJson as BusStop[];
export const stopServices: StopServices = stopServicesJson as StopServices;
