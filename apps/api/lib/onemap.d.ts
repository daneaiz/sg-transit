import type { TripLeg, TripPlan } from "@transport/shared";

export type OneMapResult = { building: string; address: string; postcode: string; lat: number; lng: number };
export function getToken(): Promise<string>;
export function search(query: string): Promise<OneMapResult[]>;
export type CommutePlace = { name: string; code: string };
export type CommuteLeg = {
  mode: "WALK" | "BUS" | "SUBWAY" | "TRAM" | "OTHER";
  route: string;
  minutes: number;
  /** Boarding and alighting stop, for bus and train legs. */
  from?: CommutePlace;
  to?: CommutePlace;
  stops?: number;
};
export type Commute = { minutes: number; walkMinutes: number; transfers: number; legs: CommuteLeg[] };
export function route(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<Commute | null>;
export function decodePolyline(s: string): [number, number][];
export function parseTripPlans(json: unknown): TripPlan[];
type LatLng = { lat: number; lng: number };
export function planTrips(
  from: LatLng, to: LatLng, when: Date, options?: { mode?: "TRANSIT" | "BUS"; signal?: AbortSignal },
): Promise<TripPlan[]>;
type NamedPlace = LatLng & { name: string; code?: string };
export function walkingLeg(from: NamedPlace, to: NamedPlace, signal?: AbortSignal): Promise<TripLeg>;

export function stationName(name: string): string;
