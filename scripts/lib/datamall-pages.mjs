import { compareService } from "../../packages/shared/src/services.ts";

const PAGE_SIZE = 500;

export async function fetchAllPages(fetchPage) {
  const all = [];
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const page = await fetchPage(skip);
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

export function toStop(row) {
  return {
    code: String(row.BusStopCode),
    name: row.Description,
    road: row.RoadName,
    lat: row.Latitude,
    lng: row.Longitude,
  };
}

export function buildStopServices(routes) {
  const sets = {};
  for (const r of routes) {
    (sets[String(r.BusStopCode)] ??= new Set()).add(String(r.ServiceNo));
  }
  const out = {};
  for (const code of Object.keys(sets).sort()) {
    out[code] = [...sets[code]].sort(compareService);
  }
  return out;
}

/** Each service's directions: the stops in order, and how many km along the route each one is. */
export function buildRoutes(rows) {
  const directions = new Map();
  for (const r of rows) {
    const key = `${r.ServiceNo}|${r.Direction}`;
    if (!directions.has(key)) directions.set(key, []);
    directions.get(key).push(r);
  }
  const out = {};
  for (const key of [...directions.keys()].sort()) {
    const inOrder = directions.get(key).sort((a, b) => a.StopSequence - b.StopSequence);
    (out[String(inOrder[0].ServiceNo)] ??= []).push({
      stops: inOrder.map((r) => String(r.BusStopCode)),
      km: inOrder.map((r) => r.Distance),
    });
  }
  return out;
}

export const MIN_STOPS = 4000;
export const MIN_ROUTE_ROWS = 20000;

/** Guard against writing a truncated download over the real stop data. */
export function checkCounts(stops, routes) {
  if (stops.length < MIN_STOPS) {
    return { ok: false, reason: `only ${stops.length} stops (expected at least ${MIN_STOPS})` };
  }
  if (routes.length < MIN_ROUTE_ROWS) {
    return { ok: false, reason: `only ${routes.length} route rows (expected at least ${MIN_ROUTE_ROWS})` };
  }
  return { ok: true };
}
