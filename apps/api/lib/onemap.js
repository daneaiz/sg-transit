// OneMap API client. Server-only: used by the API route and the geocode script.
// Docs: https://www.onemap.gov.sg/apidocs/

const BASE = "https://www.onemap.gov.sg/api";
const RENEW_MARGIN_MS = 30 * 60 * 1000; // renew 30 min before expiry

/** @type {{ token: string, expiresAt: number } | null} */
let cached = null;

/** Returns a valid access token, fetching a new one when needed. */
export async function getToken() {
  if (cached && cached.expiresAt - Date.now() > RENEW_MARGIN_MS) return cached.token;

  const email = process.env.ONEMAP_EMAIL;
  const password = process.env.ONEMAP_PASSWORD;
  if (email && password) {
    const res = await fetch(`${BASE}/auth/post/getToken`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`OneMap getToken failed (${res.status})`);
    const json = await res.json();
    if (!json.access_token) throw new Error("OneMap getToken returned no token");
    cached = { token: json.access_token, expiresAt: Number(json.expiry_timestamp) * 1000 };
    return cached.token;
  }
  if (process.env.ONEMAP_TOKEN) return process.env.ONEMAP_TOKEN;
  throw new Error("Set ONEMAP_EMAIL and ONEMAP_PASSWORD (or ONEMAP_TOKEN) in your environment");
}

/**
 * Search addresses, postcodes and building names.
 * @param {string} query
 * @returns {Promise<Array<{ building: string, address: string, postcode: string, lat: number, lng: number }>>}
 */
export async function search(query) {
  const token = await getToken();
  const url = new URL(`${BASE}/common/elastic/search`);
  url.search = new URLSearchParams({
    searchVal: query,
    returnGeom: "Y",
    getAddrDetails: "Y",
    pageNum: "1",
  }).toString();
  const res = await fetch(url, { headers: { Authorization: token } });
  if (res.status === 401 || res.status === 403) cached = null; // force a fresh token next time
  if (!res.ok) throw new Error(`OneMap search failed (${res.status})`);
  const json = await res.json();
  return (json.results ?? []).map((r) => ({
    building: r.BUILDING === "NIL" ? "" : r.BUILDING,
    address: r.ADDRESS,
    postcode: r.POSTAL === "NIL" ? "" : r.POSTAL,
    lat: Number(r.LATITUDE),
    lng: Number(r.LONGITUDE),
  }));
}

/** A moment as Singapore time: a Date to read with UTC getters. */
const toSingapore = (ms) => new Date(ms + 8 * 3600 * 1000);
const pad = (n) => String(n).padStart(2, "0");
/** OneMap's MM-DD-YYYY date, from a Singapore-shifted Date. */
const oneMapDate = (sg) => `${pad(sg.getUTCMonth() + 1)}-${pad(sg.getUTCDate())}-${sg.getUTCFullYear()}`;

/** Next weekday (Mon–Fri) at 08:30 Singapore time, as OneMap's MM-DD-YYYY and HH:MM:SS. */
function morningCommute() {
  const sg = toSingapore(Date.now());
  do sg.setUTCDate(sg.getUTCDate() + 1);
  while (sg.getUTCDay() === 0 || sg.getUTCDay() === 6);
  return { date: oneMapDate(sg), time: "08:30:00" };
}

/** Asks OneMap's routing service for a way between two points. null: there is none, as at night. */
async function routing(from, to, params, signal) {
  const token = await getToken();
  const url = new URL(`${BASE}/public/routingsvc/route`);
  url.search = new URLSearchParams({
    start: `${from.lat},${from.lng}`,
    end: `${to.lat},${to.lng}`,
    ...params,
  }).toString();
  const res = await fetch(url, { headers: { Authorization: token }, signal });
  if (res.status === 401 || res.status === 403) cached = null;
  if (res.status === 404) {
    // Its way of saying that nothing runs then: "No route found between the specified locations".
    const answer = await res.json().catch(() => null);
    if (/^No .*route found/i.test(answer?.error ?? "")) return null;
  }
  if (!res.ok) throw new Error(`OneMap route failed (${res.status})`);
  return res.json();
}

/** Fetches OneMap public transport itineraries leaving at the given Singapore date and time. OneMap gives 3 at most. */
async function itineraries(from, to, { date, time }, count, { mode = "TRANSIT", signal } = {}) {
  const json = await routing(from, to, {
    routeType: "pt",
    date,
    time,
    mode,
    maxWalkDistance: "1000",
    numItineraries: String(count),
  }, signal);
  return json?.plan?.itineraries ?? [];
}

// "MACPHERSON MRT STATION" → "MacPherson"; bus stop names are kept as given, in title case.
export const stationName = (name) => titleCase(String(name ?? "").replace(/\s+(MRT|LRT)\s+STATION$/i, ""));

/**
 * Public transport route for a weekday morning commute.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @returns {Promise<import("./onemap").Commute | null>}
 */
export async function route(from, to) {
  const [it] = await itineraries(from, to, morningCommute(), 1);
  if (!it) return null;
  const modes = new Set(["WALK", "BUS", "SUBWAY", "TRAM"]);
  const place = (p) => ({
    name: stationName(p?.name),
    code: p?.stopCode && /^[A-Z]{2}\d+$/.test(p.stopCode) ? p.stopCode : "",
  });
  return {
    minutes: Math.max(1, Math.round(it.duration / 60)),
    walkMinutes: Math.round(it.walkTime / 60),
    transfers: it.transfers ?? 0,
    legs: it.legs.map((l) => ({
      mode: modes.has(l.mode) ? l.mode : "OTHER",
      route: l.route ?? "",
      minutes: Math.max(1, Math.round(l.duration / 60)),
      ...(l.mode === "WALK" ? {} : { from: place(l.from), to: place(l.to), stops: (l.intermediateStops?.length ?? 0) + 1 }),
    })),
  };
}

/**
 * Decodes a Google encoded polyline (precision 5) into [lat, lng] pairs.
 * @param {string} s
 * @returns {[number, number][]}
 */
export function decodePolyline(s) {
  const points = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let value = 0;
    let shift = 0;
    let chunk;
    do {
      chunk = s.charCodeAt(i++) - 63;
      value |= (chunk & 0x1f) << shift;
      shift += 5;
    } while (chunk >= 0x20);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < s.length) {
    lat += next();
    lng += next();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

/** Straight-line distance in metres. Kept here so this file stays runnable by plain Node. */
function metres([lat1, lng1], [lat2, lng2]) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

// A stop this close to the line is beside it: take that pass, not a later one.
const BESIDE_M = 50;

/**
 * How far along the line (metres) each point lies. Each is searched for from the previous one onwards,
 * stopping at the first pass beside it, so a loop's later pass is never picked.
 */
function alongLine(line, points) {
  let from = { segment: 0, t: 0, along: 0 };
  let startOfSegment = 0; // metres from the start of the line to the start of from.segment
  return points.map((p) => {
    const scale = Math.cos((p[0] * Math.PI) / 180); // degrees of longitude are shorter than of latitude
    let best = null;
    let bestStart = startOfSegment;
    let start = startOfSegment;
    for (let segment = from.segment; segment < line.length - 1; segment++) {
      const a = line[segment];
      const b = line[segment + 1];
      const dy = b[0] - a[0];
      const dx = (b[1] - a[1]) * scale;
      const length = metres(a, b);
      const squared = dx * dx + dy * dy;
      let t = squared ? ((p[0] - a[0]) * dy + (p[1] - a[1]) * scale * dx) / squared : 0;
      t = Math.min(1, Math.max(segment === from.segment ? from.t : 0, t));
      const d = metres(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      if (!best || d < best.d) {
        best = { segment, t, d, along: start + t * length };
        bestStart = start;
      } else if (best.d <= BESIDE_M && d > BESIDE_M) {
        break;
      }
      start += length;
    }
    if (best) {
      from = best;
      startOfSegment = bestStart;
    }
    return from.along;
  });
}

// OneMap reports LRT as TRAM (seen live on the BP, PW and SE lines), its line in `route`, like SUBWAY.
const TRIP_MODES = { WALK: "walk", BUS: "bus", SUBWAY: "mrt", TRAM: "mrt" };

const wholeMinutes = (seconds) => Math.max(1, Math.ceil(seconds / 60));

/** One OneMap leg as a TripLeg, or null when it cannot be followed stop by stop. */
function tripLeg(leg) {
  const mode = TRIP_MODES[leg.mode];
  const line = decodePolyline(leg.legGeometry?.points ?? "");
  const places = [leg.from, ...(mode === "walk" ? [] : (leg.intermediateStops ?? [])), leg.to];
  const usable = (p) => Number.isFinite(p?.lat) && Number.isFinite(p?.lon) && (mode === "walk" || p.stopCode);
  if (!mode || line.length < 2 || !Number.isFinite(leg.distance) || !places.every(usable)) return null;

  const km = leg.distance / 1000;
  const along = alongLine(line, places.map((p) => [p.lat, p.lon]));
  const span = along[along.length - 1] - along[0];
  const stops = places.map((p, i) => ({
    code: p.stopCode ?? "",
    name: stationName(p.name),
    lat: p.lat,
    lng: p.lon,
    // The first stop is the start of the leg and the last one its end, whatever the line says.
    km: i === 0 ? 0 : i === places.length - 1 || !span ? km : ((along[i] - along[0]) / span) * km,
  }));
  return {
    mode,
    service: mode === "walk" ? "" : (leg.route ?? ""),
    towards: stops[stops.length - 1].name,
    minutes: wholeMinutes(leg.duration),
    km,
    line,
    stops,
  };
}

/**
 * Trip plans from a OneMap routing answer. A plan with any leg that cannot be followed is left out.
 * @param {unknown} json
 * @returns {import("@transport/shared").TripPlan[]}
 */
export function parseTripPlans(json) {
  return (json?.plan?.itineraries ?? []).flatMap((it) => {
    // One malformed itinerary drops that plan only.
    const legs = Array.isArray(it?.legs) ? it.legs.map(tripLeg) : [];
    if (!legs.length || legs.includes(null)) return [];
    const rides = legs.filter((l) => l.mode !== "walk").length;
    return [{
      minutes: wholeMinutes(it.duration),
      walkMinutes: Math.round(it.walkTime / 60),
      changes: Math.max(0, rides - 1),
      legs,
      ...(Number.isFinite(it.startTime) ? { leaveAt: it.startTime } : {}),
    }];
  });
}

/**
 * Up to 3 ways to make a trip by public transport, leaving at the given time.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @param {Date} when
 * @param {{ mode?: "TRANSIT" | "BUS", signal?: AbortSignal }} [options]
 */
export async function planTrips(from, to, when, options) {
  const sg = toSingapore(when.getTime());
  const time = `${pad(sg.getUTCHours())}:${pad(sg.getUTCMinutes())}:${pad(sg.getUTCSeconds())}`;
  const found = await itineraries(from, to, { date: oneMapDate(sg), time }, 3, options);
  return parseTripPlans({ plan: { itineraries: found } });
}

// The pace OneMap's own trip plans walk at. Its walking routes go faster.
const WALK_METRES_PER_SECOND = 1.2;

/**
 * The way on foot between two named places, as a leg of a trip.
 * @param {{ name: string, code?: string, lat: number, lng: number }} from
 * @param {{ name: string, code?: string, lat: number, lng: number }} to
 * @param {AbortSignal} [signal]
 * @returns {Promise<import("@transport/shared").TripLeg>}
 */
export async function walkingLeg(from, to, signal) {
  const json = await routing(from, to, { routeType: "walk" }, signal);
  const distance = json?.route_summary?.total_distance;
  const line = decodePolyline(json.route_geometry ?? "");
  if (!Number.isFinite(distance) || line.length < 2) throw new Error("OneMap found no way to walk");
  const km = distance / 1000;
  const stop = (p, along) => ({ code: p.code ?? "", name: p.name, lat: p.lat, lng: p.lng, km: along });
  return {
    mode: "walk",
    service: "",
    towards: to.name,
    minutes: wholeMinutes(distance / WALK_METRES_PER_SECOND),
    km,
    line,
    stops: [stop(from, 0), stop(to, km)],
  };
}

const KEEP = new Set(["MRT", "LRT", "NUS", "SMU", "ITE", "CBD", "HDB", "PLQ", "MBFC", "OUE", "SGH", "NTU"]);
function titleCase(s) {
  return s
    .toLowerCase()
    .split(/(\s+|-|\/|\()/)
    .map((w) => (KEEP.has(w.toUpperCase()) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join("")
    .replace(/\bMacpherson\b/, "MacPherson");
}
