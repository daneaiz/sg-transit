import { writeFileSync } from "node:fs";
import { fetchAllPages, toStop, buildRoutes, buildStopServices, checkCounts } from "./lib/datamall-pages.mjs";

const BASE = "https://datamall2.mytransport.sg/ltaodataservice/";
const key = process.env.LTA_ACCOUNT_KEY;
if (!key) {
  console.error("LTA_ACCOUNT_KEY is not set (expected in apps/api/.env.local).");
  process.exit(1);
}

async function getPage(path, skip) {
  const res = await fetch(`${BASE}${path}?$skip=${skip}`, {
    headers: { AccountKey: key, accept: "application/json" },
  });
  if (!res.ok) throw new Error(`DataMall ${path} failed: HTTP ${res.status}`);
  const json = await res.json();
  return json.value ?? [];
}

try {
  const stopRows = await fetchAllPages((s) => getPage("BusStops", s));
  const routeRows = await fetchAllPages((s) => getPage("BusRoutes", s));
  console.log(`Fetched ${stopRows.length} stops and ${routeRows.length} route rows.`);

  const check = checkCounts(stopRows, routeRows);
  if (!check.ok) throw new Error(`DataMall returned too little data: ${check.reason}`);

  const stops = stopRows.map(toStop).sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  const services = buildStopServices(routeRows);

  const dir = new URL("../packages/shared/data/", import.meta.url);
  writeFileSync(new URL("stops.json", dir), JSON.stringify(stops));
  writeFileSync(new URL("stop-services.json", dir), JSON.stringify(services));
  writeFileSync(new URL("routes.json", dir), JSON.stringify(buildRoutes(routeRows)));
  console.log("Wrote stops.json, stop-services.json and routes.json.");
} catch (err) {
  console.error(`Could not build stop data: ${err.message}`);
  console.error("No files were changed.");
  process.exit(1);
}
