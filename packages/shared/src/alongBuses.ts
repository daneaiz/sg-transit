import hawkersJson from "../data/hawker-centres.json";
import mallsJson from "../data/openstreetmap/malls.json";
import { busRoutes, stationExits, stations, stops, stopServices } from "./data";
import { distanceKm, type Point } from "./geo";
import { findRoute, MIN_PER_KM } from "./ride";
import { compareService, etaLabel } from "./services";
import type { ServiceArrivals } from "./types";

// What the buses of a stop go past: hawker centres, malls and stations, with the buses to take there without a change.
// The malls are from OpenStreetMap: what shows them must credit it.

export type PlaceKind = "food" | "mall" | "station";
/** A bus to a place: where it ends, how long it rides, and where to get off, that far from the place in a straight line. */
export type BusThere = { service: string; to: string; minutes: number; off: { code: string; name: string }; walkKm: number };
/** codes: of a station. minutes: the quickest way there, ride and walk. buses: the least walking first, then the quickest. */
export type PlaceAlong = { kind: PlaceKind; name: string; codes: string[]; lat: number; lng: number; minutes: number; buses: BusThere[] };

/** As far as anyone wants to walk from the bus. */
const WALK_KM = 0.3;
const WALK_MIN_PER_KM = 13;
/** A bus this much slower than the quickest goes the long way round. */
const tooSlow = (minutes: number, best: number) => minutes > best * 1.5 + 5;

/** The ride and the walk after it, in minutes. */
const withWalk = (b: BusThere) => b.minutes + b.walkKm * WALK_MIN_PER_KM;

/** A walk to the nearest 10 m, as it is shown. */
const tens = (km: number) => Math.round(km * 100);

type Place = { kind: PlaceKind; name: string; codes: string[]; lat: number; lng: number; doors: Point[] };
const spot = (kind: PlaceKind) => ({ name, lat, lng }: Point & { name: string }): Place => ({ kind, name, codes: [], lat, lng, doors: [{ lat, lng }] });
const places: Place[] = [
  ...hawkersJson.map(spot("food")),
  ...mallsJson.map(spot("mall")),
  ...stations.map((s): Place => ({ kind: "station", name: s.name, codes: s.codes, lat: s.lat, lng: s.lng, doors: stationExits[s.name] ?? [s] })),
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
  return [...there].map(([{ kind, name, codes, lat, lng }, found]) => {
    const all = [...found.values()], ride = Math.min(...all.map((b) => b.minutes));
    const buses = all.filter((b) => !tooSlow(b.minutes, ride)).map(({ total: _, ...b }) => b)
      .sort((a, b) => tens(a.walkKm) - tens(b.walkKm) || a.minutes - b.minutes || compareService(a.service, b.service));
    return { kind, name, codes, lat, lng, minutes: Math.ceil(Math.min(...buses.map(withWalk))), buses };
  }).sort((a, b) => a.minutes - b.minutes || (a.name < b.name ? -1 : 1));
}

/** A place with the wait for the bus in its minutes: null when none of its buses is due. buses: the soonest at the stop first. */
export type PlaceSoon = Omit<PlaceAlong, "minutes"> & { minutes: number | null };

/** How long until each bus due at a stop is there, by where it can be ridden to. */
function waitsAt(stop: string, live: ServiceArrivals[], now: number) {
  const due = live.flatMap(({ service, destination, next }) => {
    const found = findRoute(service, stop, destination);
    const eta = next.map((b) => b.eta).find((e) => etaLabel(e, now) !== null);
    if (!found || eta === undefined) return [];
    const { stops: calls } = found.route;
    // Some turn back before the end of the route.
    const ends = destination === undefined ? -1 : calls.lastIndexOf(destination);
    const wait = etaLabel(eta, now) === "Arr" ? 0 : Math.ceil((Date.parse(eta) - now) / 60000);
    return [{ service, wait, to: calls[calls.length - 1], ridden: calls.slice(found.from + 1, ends > found.from ? ends + 1 : undefined) }];
  });
  return (b: BusThere): number => {
    const waits = due.filter((d) => d.service === b.service && d.to === b.to && d.ridden.includes(b.off.code)).map((d) => d.wait);
    return Math.min(Infinity, ...waits);
  };
}

/** The places of placesAlong with the wait for the next bus added: the soonest reached first, those with no bus due last. */
export function placesSoon(stop: string, places: PlaceAlong[], live: ServiceArrivals[], now: number): PlaceSoon[] {
  const waitFor = waitsAt(stop, live, now);
  return places.map((place): PlaceSoon => {
    const all = place.buses.map((bus) => ({ bus, wait: waitFor(bus) }));
    const total = Math.min(...all.map(({ bus, wait }) => wait + withWalk(bus)));
    // Buses that come together stay in the order they had.
    const buses = all.sort((a, b) => (a.wait === b.wait ? 0 : a.wait - b.wait)).map(({ bus }) => bus);
    return { ...place, buses, minutes: Number.isFinite(total) ? Math.ceil(total) : null };
  }).sort((a, b) => (a.minutes ?? Infinity) === (b.minutes ?? Infinity) ? 0 : (a.minutes ?? Infinity) - (b.minutes ?? Infinity));
}
