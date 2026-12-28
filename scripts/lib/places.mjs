// Shapes the lists of malls and hawker centres that the app shows along bus routes.

const round = (n) => Math.round(n * 1e5) / 1e5;
const M_PER_DEGREE = 111_195;
const metres = (a, b) => Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * M_PER_DEGREE;
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** A mall drawn in parts, or both as a point and as a building, is within this of itself. */
const SAME_M = 400;
// Tagged as malls, but a hawker centre or not a place to go to by that name.
const NOT_MALLS = /food centre|^(bencoolen|orchard building|the oasis|big block)$/i;

/** OpenStreetMap's malls as { name, lat, lng }, each once. */
export function toMalls(elements) {
  const malls = [];
  for (const { tags, center, lat = center?.lat, lon = center?.lon } of elements) {
    const name = (tags?.["name:en"] ?? tags?.name ?? "").trim();
    if (!name || lat === undefined || lon === undefined || NOT_MALLS.test(name)) continue;
    const at = { lat, lng: lon };
    const key = name.toLowerCase().replace(/s$/, "");
    const same = malls.find((m) => m.key === key && metres(m, at) < SAME_M);
    if (!same) malls.push({ key, name, ...at, parts: 1 });
    else {
      same.lat = (same.lat * same.parts + at.lat) / (same.parts + 1);
      same.lng = (same.lng * same.parts + at.lng) / (same.parts + 1);
      same.parts++;
    }
  }
  return malls.map(({ name, lat, lng }) => ({ name, lat: round(lat), lng: round(lng) })).sort(byName);
}

/** What people call a hawker centre, from "Redhill Lane Blk 85 (Redhill Food Centre)" and the like. */
export function hawkerName(name) {
  const [, first, , inside] = /^(.*?)\s*(\((.*)\))?$/.exec(name.trim());
  const [, road, block] = /^(.+?) (Blk .+)$/.exec(first) ?? [];
  // Without a block, what is in brackets is only another name.
  const best = road && inside ? inside : road ? `${block} ${road}` : first;
  if (best.startsWith("Blk ") && !inside) return best;
  return best.replace(/\/(Cooked )?Food Centre$/, " and Food Centre").replace(/\/.*$/, "");
}

/** The hawker centres open now, from the National Environment Agency's list, as { name, lat, lng }. */
export function toHawkers(features) {
  return features
    .filter(({ properties: p }) => /^(Existing|Interim)/.test(p.STATUS ?? "") && p.NUMBER_OF_COOKED_FOOD_STALLS !== 0)
    .map(({ properties, geometry }) => ({
      name: hawkerName(properties.NAME), lat: round(geometry.coordinates[1]), lng: round(geometry.coordinates[0]),
    }))
    // One in two halves is on the list twice.
    .filter(({ name }, i, all) => all.findIndex((o) => o.name === name) === i)
    .sort(byName);
}
