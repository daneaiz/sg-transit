// Writes packages/shared/data/stations.json from OneMap: where each MRT and LRT station is.
import { writeFileSync } from "node:fs";
import { getToken, stationName } from "../apps/api/lib/onemap.js";
import { toStations } from "./lib/stations.mjs";

// Gul Circle and Jurong East are missing from, or incomplete in, the general lists.
const QUERIES = ["MRT STATION", "LRT STATION", "GUL CIRCLE MRT STATION", "JURONG EAST MRT STATION"];
const PAUSE_MS = 300;
const BUSY_WAIT_MS = 15_000;
const TRIES = 5;
const MIN_STATIONS = 150;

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
  const stations = toStations(rows, stationName);
  if (stations.length < MIN_STATIONS) throw new Error(`only ${stations.length} stations found`);
  writeFileSync(new URL("../packages/shared/data/stations.json", import.meta.url), JSON.stringify(stations));
  console.log(`Wrote ${stations.length} stations.`);
} catch (err) {
  console.error(`Could not build station data: ${err.message}. No files were changed.`);
  process.exit(1);
}
