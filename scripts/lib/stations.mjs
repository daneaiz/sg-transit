// "BUGIS MRT STATION (DT14 / EW12)": only entries with a code are stations, the rest are shops inside them.
const STATION = /^(\S.*) (?:MRT|LRT) STATION \(([^)]+)\)$/;
/** Station numbers on lines that run. OneMap also lists those of lines being built, such as JS8 and CR5. */
const CODE = /\b(?:NS|EW|CG|NE|CC|CE|DT|TE|BP|SE|SW|PE|PW)\d+\b|\b(?:STC|PTC)\b/g;

/**
 * The stations found, plus any already known that this search left out: OneMap's pages can skip an entry.
 * @param {{ name: string }[]} known
 * @param {{ name: string }[]} found
 */
export function keepKnown(known, found) {
  const names = new Set(found.map((s) => s.name));
  return [...found, ...known.filter((s) => !names.has(s.name))].sort((a, b) => (a.name < b.name ? -1 : 1));
}

/**
 * One entry per station name, with its numbers on each line, placed midway between its lines' platforms.
 * @param {{ BUILDING: string, LATITUDE: string, LONGITUDE: string }[]} rows OneMap search results
 * @param {(name: string) => string} nameOf how the trip planner writes a station's name
 */
export function toStations(rows, nameOf) {
  const byName = new Map();
  const codes = new Map();
  for (const r of rows) {
    const m = STATION.exec(r.BUILDING ?? "");
    const at = [Number(r.LATITUDE), Number(r.LONGITUDE)];
    if (!m || !at.every(Number.isFinite)) continue;
    const name = nameOf(m[1]);
    // The same platform can be listed at several exits: the last one stands for it.
    codes.set(name, new Set([...(codes.get(name) ?? []), ...(m[2].match(CODE) ?? [])]));
    byName.set(name, (byName.get(name) ?? new Map()).set(m[2], at));
  }
  const mean = (xs) => Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(6));
  return [...byName]
    .map(([name, platforms]) => {
      const at = [...platforms.values()];
      return { name, lat: mean(at.map((p) => p[0])), lng: mean(at.map((p) => p[1])), codes: [...codes.get(name)].sort() };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}

const metres = (a, b) => Math.hypot((a.lat - b.lat) * 110_570, (a.lng - b.lng) * 111_290);
const letter = (code) => code.replace(/^Exit /, "");
/** "2" before "10", and numbers before letters. */
const inOrder = (a, b) => a.code.localeCompare(b.code, "en", { numeric: true });

/**
 * The exits of each station, by its name. LTA lists the newest by number only ("CC9", "DT37 / TE31"), and some exits twice: the one
 * closest to the station stands for them.
 * @param {{ properties: { STATION_NA: string, EXIT_CODE: string }, geometry: { coordinates: number[] } }[]} features
 * @param {{ name: string, lat: number, lng: number, codes: string[] }[]} stations
 */
export function toExits(features, stations) {
  const byName = new Map(stations.map((s) => [s.name.toUpperCase(), s]));
  const byCode = new Map(stations.flatMap((s) => s.codes.map((c) => [c, s])));
  const found = new Map();
  for (const { properties: p, geometry } of features) {
    const listed = p.STATION_NA.trim();
    const station = listed.split(" / ").map((code) => byCode.get(code)).find(Boolean) ?? byName.get(listed.replace(/ (?:MRT|LRT) STATION$/, ""));
    const [lng, lat] = geometry.coordinates.map((x) => Number(x.toFixed(6)));
    if (!station || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const exit = { code: letter(p.EXIT_CODE.trim()), lat, lng };
    const exits = found.get(station.name) ?? new Map();
    const same = exits.get(exit.code);
    if (!same || metres(exit, station) < metres(same, station)) exits.set(exit.code, exit);
    found.set(station.name, exits);
  }
  return Object.fromEntries(
    [...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, exits]) => [name, [...exits.values()].sort(inOrder)]),
  );
}
