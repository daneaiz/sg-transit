export type BusStop = { code: string; name: string; road: string; lat: number; lng: number };
export type StopServices = Record<string, string[]>;
export type Load = "SEA" | "SDA" | "LSD";
export type NextBus = { eta: string; load: Load; wheelchair: boolean; type: "SD" | "DD" | "BD" };
/** destination: bus stop code where this service ends (from DataMall), when known. */
export type ServiceArrivals = { service: string; operator: string; destination?: string; next: NextBus[] };
export type ArrivalsResponse = { stop: string; fetchedAt: string; services: ServiceArrivals[] };
export type AlertsResponse = {
  status: "normal" | "disrupted";
  lines: string[];
  message: string;
  fetchedAt: string;
};
export type PlaceResult = { building: string; address: string; postcode: string; lat: number; lng: number };
export type ServiceRow = ServiceArrivals & { operating: boolean };
