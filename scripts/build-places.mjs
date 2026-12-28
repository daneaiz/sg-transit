// Writes packages/shared/data/hawker-centres.json from the National Environment Agency's list on data.gov.sg, and
// openstreetmap/malls.json beside it from OpenStreetMap. The second is OpenStreetMap's data and under its licence, so it is kept
// apart from the rest: see the README there.
import { writeFileSync } from "node:fs";
import { toHawkers, toMalls } from "./lib/places.mjs";

const URL_MALLS = "https://overpass-api.de/api/interpreter";
const QUERY = `[out:json][timeout:90];
area["ISO3166-1"="SG"][admin_level=2]->.sg;
nwr["shop"="mall"]["name"](area.sg);
out center tags;`;
/** "Hawker Centres (GEOJSON)". */
const URL_HAWKERS = "https://api-open.data.gov.sg/v1/public/api/datasets/d_4a086da0a5553be1d89383cd90d07ecd/poll-download";
const MIN_MALLS = 180;
const MIN_HAWKERS = 100;

const data = new URL("../packages/shared/data/", import.meta.url);

async function get(url, from, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`${from} failed (${res.status}). Try again in a few minutes`);
  return res.json();
}

async function getHawkers() {
  const { data: file } = await get(URL_HAWKERS, "data.gov.sg");
  if (!file?.url) throw new Error("data.gov.sg gave no list of hawker centres");
  return toHawkers((await get(file.url, "data.gov.sg")).features);
}

async function getMalls() {
  const body = new URLSearchParams({ data: QUERY });
  return toMalls((await get(URL_MALLS, "OpenStreetMap's server", { method: "POST", body, headers: { "User-Agent": "bus-places/1.0" } })).elements);
}

try {
  const [hawkers, malls] = await Promise.all([getHawkers(), getMalls()]);
  if (hawkers.length < MIN_HAWKERS) throw new Error(`only ${hawkers.length} hawker centres came back`);
  if (malls.length < MIN_MALLS) throw new Error(`only ${malls.length} malls came back`);
  writeFileSync(new URL("hawker-centres.json", data), JSON.stringify(hawkers));
  writeFileSync(new URL("openstreetmap/malls.json", data), JSON.stringify(malls));
  console.log(`Wrote ${hawkers.length} hawker centres and ${malls.length} malls.`);
} catch (err) {
  console.error(`Could not build the places: ${err.message}. No files were changed.`);
  process.exit(1);
}
