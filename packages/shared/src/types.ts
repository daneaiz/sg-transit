export type BusStop = { code: string; name: string; road: string; lat: number; lng: number };
/** codes: its number on each line, such as "CC10". None for the Sentosa Express. */
export type Station = { name: string; lat: number; lng: number; codes: string[] };
/** code: the letter or number on its sign. */
export type StationExit = { code: string; lat: number; lng: number };
export type StopServices = Record<string, string[]>;
/** One direction of a bus service. km: how far along the route each stop is. */
export type BusRoute = { stops: string[]; km: number[] };
export type BusRoutes = Record<string, BusRoute[]>;
export type Load = "SEA" | "SDA" | "LSD";
export type NextBus = {
  eta: string; load: Load; wheelchair: boolean; type: "SD" | "DD" | "BD";
  /** Where the bus is. Left out when LTA is not tracking it, such as before it sets off. */
  lat?: number; lng?: number;
};
/** destination: bus stop code where this service ends (from DataMall), when known. */
export type ServiceArrivals = { service: string; operator: string; destination?: string; next: NextBus[] };
export type ArrivalsResponse = { stop: string; fetchedAt: string; services: ServiceArrivals[] };
export type AlertsResponse = {
  status: "normal" | "disrupted";
  lines: string[];
  message: string;
  fetchedAt: string;
};
/** Planned maintenance by LTA, when bus times may be missing. ISO times. */
export type MaintenanceNotice = { from: string; until: string };
export type NoticesResponse = { notices: MaintenanceNotice[] };
export type PlaceResult = { building: string; address: string; postcode: string; lat: number; lng: number };
export type ServiceRow = ServiceArrivals & { operating: boolean };
export type TripMode = "bus" | "mrt" | "walk";
/** km: distance along the leg from its first stop. code: bus stop or station code, "" if none. */
export type TripStop = { code: string; name: string; lat: number; lng: number; km: number };
/** Walk legs have service "" and stops [start, end]. line: [lat, lng] pairs. towards: the alighting stop's name. */
export type TripLeg = {
  mode: TripMode;
  service: string;
  towards: string;
  minutes: number;
  km: number;
  line: [number, number][];
  stops: TripStop[];
  /** A bus ridden with no destination (see ridePlan). Its line runs straight from stop to stop: legLine follows the roads. */
  ride?: true;
  /** A walk that goes through a gate the rider saved. */
  gate?: Gate;
  /** The other way to make the same walk: round by the streets, or back through the gate. */
  other?: Omit<TripLeg, "other">;
};
/** A spot where the rider cuts through that maps do not know: between blocks, or a side gate. The screens say "shortcut". name: "Shortcut on Marine Parade Rd". near: the closest bus stop. */
export type Gate = { lat: number; lng: number; name: string; near: string };
/** leaveAt: when to set off, in ms, when known. */
export type TripPlan = { minutes: number; walkMinutes: number; changes: number; legs: TripLeg[]; leaveAt?: number };
/** later: with no plans for now, the first trips once buses and trains run again. */
export type TripPlansResponse = { plans: TripPlan[]; later?: TripPlan[] };
