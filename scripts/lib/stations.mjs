// "BUGIS MRT STATION (DT14 / EW12)": only entries with a code are stations, the rest are shops inside them.
const STATION = /^(\S.*) (?:MRT|LRT) STATION \(([^)]+)\)$/;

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
 * One entry per station name, placed midway between its lines' platforms.
 * @param {{ BUILDING: string, LATITUDE: string, LONGITUDE: string }[]} rows OneMap search results
 * @param {(name: string) => string} nameOf how the trip planner writes a station's name
 */
export function toStations(rows, nameOf) {
  const byName = new Map();
  for (const r of rows) {
    const m = STATION.exec(r.BUILDING ?? "");
    const at = [Number(r.LATITUDE), Number(r.LONGITUDE)];
    if (!m || !at.every(Number.isFinite)) continue;
    const name = nameOf(m[1]);
    // The same platform can be listed at several exits: the last one stands for it.
    byName.set(name, (byName.get(name) ?? new Map()).set(m[2], at));
  }
  const mean = (xs) => Number((xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(6));
  return [...byName]
    .map(([name, platforms]) => {
      const at = [...platforms.values()];
      return { name, lat: mean(at.map((p) => p[0])), lng: mean(at.map((p) => p[1])) };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}
