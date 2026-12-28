import hawkersJson from "../data/hawker-centres.json";
import mallsJson from "../data/openstreetmap/malls.json";
import { busRoutes, stationExits, stations, stops, stopServices } from "./data";
import { distanceKm, type Point } from "./geo";
import { MIN_PER_KM } from "./ride";
import { compareService } from "./services";

// What the buses of a stop go past: hawker centres, malls and stations, with the buses to take there without a change.
// The malls are from OpenStreetMap: what shows them must credit it.

export type PlaceKind = "food" | "mall" | "station";
/** A bus to a place: where it ends, how long it rides, and where to get off, that far from the place in a straight line. */
export type BusThere = { service: string; to: string; minutes: number; off: { code: string; name: string }; walkKm: number };
/** codes: of a station. minutes: the quickest way there, ride and walk. buses: the least walking first, then the quickest. */
export type PlaceAlong = { kind: PlaceKind; name: string; codes: string[]; minutes: number; buses: BusThere[] };

/** As far as anyone wants to walk from the bus. */
const WALK_KM = 0.3;
const WALK_MIN_PER_KM = 13;
/** A bus this much slower than the quickest goes the long way round. */
const tooSlow = (minutes: number, best: number) => minutes > best * 1.5 + 5;

/** Less of a difference than this is none, as times are rough and walks a straight line. */
const SAME_MIN = 0.5;
const SAME_WALK_KM = 0.015;

/** The ride and the walk after it, in minutes. */
const withWalk = (b: BusThere) => b.minutes + b.walkKm * WALK_MIN_PER_KM;

/** Which buses to a place are the fastest, with the walk, and which leave the least to walk. None where they are all about the same. */
export function bestBuses(buses: BusThere[]): { fastest: BusThere[]; leastWalk: BusThere[] } {
  const walk = (b: BusThere) => b.walkKm;
  const least = (of: (b: BusThere) => number, same: number) => {
    const all = buses.map(of), low = Math.min(...all);
    return Math.max(...all) - low < same * 2 ? [] : buses.filter((b) => of(b) - low < same);
  };
  return { fastest: least(withWalk, SAME_MIN), leastWalk: least(walk, SAME_WALK_KM) };
}

/** A walk to the nearest 10 m, as it is shown. */
const tens = (km: number) => Math.round(km * 100);

type Place = { kind: PlaceKind; name: string; codes: string[]; doors: Point[] };
const spot = (kind: PlaceKind) => ({ name, lat, lng }: Point & { name: string }): Place => ({ kind, name, codes: [], doors: [{ lat, lng }] });
const places: Place[] = [
  ...hawkersJson.map(spot("food")),
  ...mallsJson.map(spot("mall")),
  ...stations.map((s): Place => ({ kind: "station", name: s.name, codes: s.codes, doors: stationExits[s.name] ?? [s] })),
];
const byCode = new Map(stops.map((s) => [s.code, s]));

/** A little more than WALK_KM, in degrees: a quick first look. */
const NEAR = 0.003;
const known = new Map<string, { place: Place; km: number }[]>();
/** The places within a walk of a stop. */
function around(code: string) {
  let found = known.get(code);
  if (found) return found;
  found = [];
  const stop = byCode.get(code);
  if (stop) {
    for (const place of places) {
      let km = Infinity;
      for (const d of place.doors) {
        if (Math.abs(d.lat - stop.lat) < NEAR && Math.abs(d.lng - stop.lng) < NEAR) km = Math.min(km, distanceKm(stop, d));
      }
      if (km <= WALK_KM) found.push({ place, km });
    }
  }
  known.set(code, found);
  return found;
}

/** The places along every bus from a stop, the quickest to reach first. Leaves out those already within a walk of it. */
export function placesAlong(stop: string): PlaceAlong[] {
  const here = new Set(around(stop).map((a) => a.place));
  const there = new Map<Place, Map<string, BusThere & { total: number }>>();
  for (const service of stopServices[stop] ?? []) {
    for (const route of busRoutes[service] ?? []) {
      const from = route.stops.indexOf(stop);
      if (from < 0) continue;
      for (let i = from + 1; i < route.stops.length; i++) {
        const off = byCode.get(route.stops[i]);
        if (!off) continue;
        for (const { place, km } of around(off.code)) {
          if (here.has(place)) continue;
          const ride = (route.km[i] - route.km[from]) * MIN_PER_KM, total = ride + km * WALK_MIN_PER_KM;
          const buses = there.get(place) ?? new Map<string, BusThere & { total: number }>();
          there.set(place, buses);
          if ((buses.get(service)?.total ?? Infinity) <= total) continue;
          buses.set(service, {
            service, to: route.stops[route.stops.length - 1], minutes: Math.max(1, Math.ceil(ride)), off: { code: off.code, name: off.name }, walkKm: km, total,
          });
        }
      }
    }
  }
  return [...there].map(([{ kind, name, codes }, found]) => {
    const all = [...found.values()], ride = Math.min(...all.map((b) => b.minutes));
    const buses = all.filter((b) => !tooSlow(b.minutes, ride)).map(({ total: _, ...b }) => b)
      .sort((a, b) => tens(a.walkKm) - tens(b.walkKm) || a.minutes - b.minutes || compareService(a.service, b.service));
    return { kind, name, codes, minutes: Math.ceil(Math.min(...buses.map(withWalk))), buses };
  }).sort((a, b) => a.minutes - b.minutes || (a.name < b.name ? -1 : 1));
}
