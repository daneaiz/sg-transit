// Draws what the light app's opening story shows: the island as a dot for every bus stop, white to be tinted, and as lines the
// trip it takes across it (bus 2 from Changi Village, then the East-West Line to Lakeside) and every MRT line.
// Run `node scripts/build-light-story.mjs`: writes apps/mobile/assets/light/island.png and apps/mobile/src/lib/lightStory.json.
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const root = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(root(path), "utf8"));
const stops = read("packages/shared/data/stops.json");
const stations = read("packages/shared/data/stations.json");
const routes = read("packages/shared/data/routes.json");

const W = 390, SIDE = 18, EDGE = 6;
const lngs = stops.map((s) => s.lng), lats = stops.map((s) => s.lat);
const west = Math.min(...lngs), north = Math.max(...lats);
const squash = Math.cos((1.35 * Math.PI) / 180);
const scale = (W - 2 * SIDE) / ((Math.max(...lngs) - west) * squash);
const height = Math.ceil((north - Math.min(...lats)) * scale) + 2 * EDGE;
const at = (p) => [SIDE + (p.lng - west) * squash * scale, EDGE + (north - p.lat) * scale];

/** Fewer points for the same line, none of it further off than `most`. */
function simpler(line, most) {
  if (line.length < 3) return line;
  const [[ax, ay], [bx, by]] = [line[0], line.at(-1)];
  const [dx, dy] = [bx - ax, by - ay];
  const off = ([x, y]) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + dx * t - x, ay + dy * t - y);
  };
  let far = 1;
  line.forEach((p, i) => {
    if (i > 0 && i < line.length - 1 && off(p) > off(line[far])) far = i;
  });
  if (off(line[far]) <= most) return [line[0], line.at(-1)];
  return [...simpler(line.slice(0, far + 1), most).slice(0, -1), ...simpler(line.slice(far), most)];
}
const tidy = (line, most) => simpler(line, most).map((p) => p.map((v) => +v.toFixed(1)));

const named = Object.fromEntries(stops.map((s) => [s.code, s]));
/** The stations of a line, in the order of their numbers. */
const lineOf = (prefix, from = 0, to = 99) => stations
  .flatMap((s) => s.codes.filter((c) => new RegExp(`^${prefix}\\d+$`).test(c)).map((c) => ({ n: Number(c.slice(2)), s })))
  .filter(({ n }) => n >= from && n <= to).sort((a, b) => a.n - b.n).map(({ s }) => at(s));

const bus = routes["2"].find((r) => named[r.stops[0]].name.startsWith("Changi Village")).stops.map((c) => named[c]);
const off = bus.findIndex((s) => s.name.startsWith("Tanah Merah Stn"));
if (off < 0) throw new Error("bus 2 no longer stops at Tanah Merah");
const train = lineOf("EW", 4, 26);
const lines = ["NS", "EW", "CG", "NE", "CC", "DT", "TE"].map((code) => ({
  // The branch to the airport leaves from Tanah Merah.
  code: code === "CG" ? "EW" : code, line: tidy([...(code === "CG" ? train.slice(0, 1) : []), ...lineOf(code)], 1.2),
}));

writeFileSync(root("apps/mobile/src/lib/lightStory.json"), `${JSON.stringify({
  width: W, height, bus: tidy([...bus.slice(0, off + 1).map(at), train[0]], 0.7), train: tidy(train, 0.7), lines,
})}\n`);
const dots = stops.map((s) => at(s)).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r=".85"/>`).join("");
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * 3}" height="${height * 3}" viewBox="0 0 ${W} ${height}" fill="#fff">${dots}</svg>`))
  .png({ palette: true, colours: 32 }).toFile(root("apps/mobile/assets/light/island.png").pathname.replaceAll("%20", " "));
