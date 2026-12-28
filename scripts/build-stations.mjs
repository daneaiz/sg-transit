// Writes packages/shared/data/stations.json from OneMap: where each MRT and LRT station is, and its numbers.
// Writes station-exits.json beside it from LTA's list on data.gov.sg: where each station's exits are.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { getToken, stationName } from "../apps/api/lib/onemap.js";
import { keepKnown, toExits, toStations } from "./lib/stations.mjs";

// These are missing from, or incomplete in, the general lists.
const QUERIES = ["MRT STATION", "LRT STATION", "GUL CIRCLE MRT STATION", "JURONG EAST MRT STATION", "MARINA BAY MRT STATION"];
/** OneMap gives this station only the number of a line being built. */
const CODES = { "Jurong East": ["EW24", "NS1"] };
// On OneMap's list, but not open on 28 Dec 2026, so a trip cannot collect them. Its trip planner stops trains at Marina
// South all the same. Take a name off when its station opens, and off apps/api/lib/notOpen.ts too.
const NOT_SERVED = new Set(["Bukit Brown", "Defu", "Marina South", "Mount Pleasant", "Pasir Ris East", "Teck Ghee"]);
const PAUSE_MS = 300;
const BUSY_WAIT_MS = 15_000;
const TRIES = 5;
const MIN_STATIONS = 150;
const MIN_WITH_EXITS = 150;
/** "LTA MRT Station Exit". */
const EXITS_URL = "https://api-open.data.gov.sg/v1/public/api/datasets/d_b39d3a0871985372d7e1637193335da5/poll-download";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function getPage(token, query, page) {
  const url = new URL("https://www.onemap.gov.sg/api/common/elastic/search");
  url.search = new URLSearchParams({ searchVal: query, returnGeom: "Y", getAddrDetails: "Y", pageNum: String(page) }).toString();
  await wait(PAUSE_MS);
  let res = await fetch(url, { headers: { Authorization: token } });
  // 429: asked too often. Give it time, a few times over, then give up.
  for (let i = 1; res.status === 429 && i < TRIES; i++) {
    await wait(BUSY_WAIT_MS);
    res = await fetch(url, { headers: { Authorization: token } });
  }
  if (!res.ok) throw new Error(`OneMap search failed (${res.status})`);
  return res.json();
}

async function getExits() {
  const get = async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`data.gov.sg failed (${res.status})`);
    return res.json();
  };
  const { data } = await get(EXITS_URL);
  if (!data?.url) throw new Error("data.gov.sg gave no exit list");
  return (await get(data.url)).features;
}

try {
  const token = await getToken();
  const rows = [];
  for (const query of QUERIES) {
    // One page at a time: OneMap limits how often it can be asked.
    for (let page = 1, pages = 1; page <= pages; page++) {
      const { results, totalNumPages } = await getPage(token, query, page);
      rows.push(...results);
      pages = totalNumPages;
    }
  }
  const file = new URL("../packages/shared/data/stations.json", import.meta.url);
  const known = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const found = toStations(rows, stationName);
  const stations = keepKnown(known, found).filter((s) => !NOT_SERVED.has(s.name))
    .map((s) => ({ ...s, codes: CODES[s.name] ?? s.codes }));
  if (found.length < MIN_STATIONS) throw new Error(`only ${found.length} stations found`);
  const exits = toExits(await getExits(), stations);
  const withExits = Object.keys(exits).length;
  if (withExits < MIN_WITH_EXITS) throw new Error(`only ${withExits} stations with exits found`);
  writeFileSync(file, JSON.stringify(stations));
  writeFileSync(new URL("station-exits.json", file), JSON.stringify(exits));
  console.log(`Wrote ${stations.length} stations, ${withExits} of them with exits.`);
} catch (err) {
  console.error(`Could not build station data: ${err.message}. No files were changed.`);
  process.exit(1);
}
