// Writes packages/shared/data/openstreetmap/road-lines.json: the roads each bus takes from stop to stop, from OpenStreetMap.
// That file is OpenStreetMap's data and under its licence, so it is kept apart from the rest: see the README beside it.
import { readFileSync, writeFileSync } from "node:fs";
import { buildRoads, encodeLine, matchRoutes } from "./lib/roads.mjs";

const URL_ROADS = "https://overpass-api.de/api/interpreter";
const KINDS = ["motorway", "trunk", "primary", "secondary", "tertiary"].flatMap((k) => [k, `${k}_link`])
  .concat("unclassified", "residential", "living_street", "service", "busway").join("|");
// Singapore, and the part of Johor Bahru that buses go to.
const QUERY = `[out:json][timeout:110][maxsize:900000000];
way[highway~"^(${KINDS})$"][service!~"^(parking_aisle|driveway|drive-through)$"](1.21,103.60,1.475,104.05);
out body geom qt;`;
const MIN_ROADS = 40_000;
const MIN_SHARE = 0.9;

const data = new URL("../packages/shared/data/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, data), "utf8"));

try {
  const res = await fetch(URL_ROADS, {
    method: "POST", body: new URLSearchParams({ data: QUERY }), headers: { "User-Agent": "bus-road-lines/1.0" },
  });
  if (!res.ok) throw new Error(`OpenStreetMap's server failed (${res.status}). Try again in a few minutes`);
  const { elements, osm3s } = await res.json();
  if (!(elements?.length >= MIN_ROADS)) throw new Error(`only ${elements?.length ?? 0} roads came back`);
  console.log(`Fetched ${elements.length} roads as of ${osm3s?.timestamp_osm_base}. Matching the buses takes about a minute.`);

  const { lines, pairs } = matchRoutes(read("routes.json"), read("stops.json"), buildRoads(elements));
  const known = Object.keys(lines).length;
  console.log(`Found the road for ${known} of ${pairs} ways from a stop to the next. The rest stay straight.`);
  if (known < pairs * MIN_SHARE) throw new Error("too few were found");

  const text = Object.fromEntries(Object.entries(lines).map(([key, line]) => [key, encodeLine(line)]));
  writeFileSync(new URL("openstreetmap/road-lines.json", data), JSON.stringify(text));
  console.log("Wrote openstreetmap/road-lines.json.");
} catch (err) {
  console.error(`Could not build the road lines: ${err.message}`);
  console.error("No files were changed.");
  process.exit(1);
}
