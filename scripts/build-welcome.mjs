// Draws the pictures of the welcome story in the folder given: Nyala's layers as PNGs, ready for apps/mobile/assets/welcome,
// and as SVGs the island dark and lit, and the town that bus 51 rides through.
// Run `node scripts/build-welcome.mjs <folder>`, then save each SVG from a browser at 3 times its size, with no background,
// as apps/mobile/assets/welcome/*.png. The lit island is a JPEG on #0B1524, as its glow makes a large PNG.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LAYERS, png } from "./lib/nyala.mjs";

const out = process.argv[2];
if (!out) throw new Error("say which folder to draw into");
const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const stops = read("packages/shared/data/stops.json");
const ride = read("apps/mobile/src/lib/welcomeRide.json");

mkdirSync(out, { recursive: true });
const save = (name, [x, y, width, height], inner) =>
  writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}">${inner}</svg>`);

// Big enough for his largest place, 4 points to a pixel on a phone with 3 dots to a point.
for (const [name, layer] of Object.entries(LAYERS)) writeFileSync(`${out}/nyala-${name}.png`, png(layer, 12));

// The island: every bus stop as a dot.
{
  const W = 390, H = 300, squash = Math.cos((1.35 * Math.PI) / 180);
  const scale = (W - 28) / ((104.032 - 103.6165) * squash);
  const at = stops.map((s) => [(14 + (s.lng - 103.6165) * squash * scale).toFixed(1), (H / 2 - (s.lat - 1.365) * scale).toFixed(1)]);
  const dots = (r, fill) => at.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join("");
  save("island-dark", [0, 0, W, H], dots(0.85, "#4A617C"));
  save("island-lit", [0, 0, W, H], `<radialGradient id="g"><stop offset="0" stop-color="#FED415" stop-opacity=".032"/><stop offset="1" stop-color="#FED415" stop-opacity="0"/></radialGradient>${dots(7, "url(#g)")}${dots(0.95, "#FED415")}`);
}

// The town: the ride's line and stops, unlit, among the stops around it.
{
  const { from, scale, line } = ride;
  const squash = Math.cos((1.29 * Math.PI) / 180);
  const near = ([x, y]) => Math.min(...line.slice(1).map(([bx, by], i) => {
    const [ax, ay] = line[i];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(ax + dx * t - x, ay + dy * t - y);
  }));
  const others = stops.map((s) => [s.lng * squash * scale + from[0], from[1] - s.lat * scale])
    .filter(([x, y]) => x > -95 && x < 485 && y > 70 && y < 520 && near([x, y]) > 7);
  save("town", [-100, 65, 590, 460],
    others.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4" fill="#33475F"/>`).join("")
    + `<path d="M${line.map((p) => p.join(" ")).join("L")}" fill="none" stroke="#33475F" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
    + ride.stops.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#0B1524" stroke="#6B8096" stroke-width="3"/>`).join(""));
}
