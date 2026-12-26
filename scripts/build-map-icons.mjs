// Draws the plates behind station numbers and exit letters on the Explore map, and its pin, as apps/mobile/assets/map/*.png.
// Run `node scripts/build-map-icons.mjs` after changing a colour here or a line in packages/shared/src/mrt.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

/** 1 is only there because every image needs it: phones take the sharper one. */
const SCALES = [1, 3];
const SAMPLES = 4;
const LRT = "#6b6c72";

const mrt = readFileSync(new URL("../packages/shared/src/mrt.ts", import.meta.url), "utf8");
const lines = [...mrt.matchAll(/code: "(\w+)", name: "[^"]+", color: "(#\w+)"/g)].map((m) => [m[1], m[2]]);
if (lines.length === 0) throw new Error("no line colours found");

const MODES = {
  light: { edge: "#ffffff", exit: "#566575", picked: "#fed415", pickedEdge: "#152238", pin: "#152238", hole: "#ffffff" },
  dark: { edge: "#0f1928", exit: "#a3b3c2", picked: "#fed415", pickedEdge: "#0f1928", pin: "#edf2f6", hole: "#152238" },
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Whether a point is in a rounded box that starts `inset` in from the edges. */
function inBox(x, y, w, h, inset, radius) {
  const dx = Math.max(inset + radius - x, x - (w - inset - radius), 0);
  const dy = Math.max(inset + radius - y, y - (h - inset - radius), 0);
  return Math.hypot(dx, dy) <= radius;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
}

/** Colours a picture by what is at each spot: null for nothing. Sizes in points. */
function draw(width, height, colorAt, scale) {
  const [w, h] = [width * scale, height * scale];
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = [0];
    for (let x = 0; x < w; x++) {
      const sum = [0, 0, 0];
      let covered = 0;
      for (let i = 0; i < SAMPLES * SAMPLES; i++) {
        const color = colorAt((x + ((i % SAMPLES) + 0.5) / SAMPLES) / scale, (y + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES) / scale);
        if (!color) continue;
        covered++;
        color.forEach((c, j) => (sum[j] += c));
      }
      row.push(...sum.map((c) => (covered ? Math.round(c / covered) : 0)), Math.round((covered * 255) / SAMPLES ** 2));
    }
    rows.push(Buffer.from(row));
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A rounded box with an edge around it. */
function plate({ width, height, radius, border, fill, edge }) {
  const [inner, outer] = [rgb(fill), rgb(edge)];
  return [width, height, (x, y) => {
    if (inBox(x, y, width, height, border, radius - border)) return inner;
    return inBox(x, y, width, height, 0, radius) ? outer : null;
  }];
}

const HEAD = { y: 18, r: 15 }, TIP = { y: 41, r: 1.2 }, PIN_EDGE = 2.4, HOLE = 5.2;

/** How far a spot is outside a round head joined to a small round tip below it; negative inside. */
function outsidePin(x, y) {
  const [px, py] = [Math.abs(x - 18), y - HEAD.y];
  const long = TIP.y - HEAD.y;
  const b = (HEAD.r - TIP.r) / long;
  const a = Math.sqrt(1 - b * b);
  const k = -b * px + a * py;
  if (k < 0) return Math.hypot(px, py) - HEAD.r;
  if (k > a * long) return Math.hypot(px, py - long) - TIP.r;
  return px * a + py * b - HEAD.r;
}

/** A map pin with a hole in its head, 36 by 46. */
function pin({ fill, edge, hole }) {
  const [inner, outer, middle] = [rgb(fill), rgb(edge), rgb(hole)];
  return [36, 46, (x, y) => {
    if (Math.hypot(x - 18, y - HEAD.y) <= HOLE) return middle;
    const far = outsidePin(x, y);
    return far <= 0 ? inner : far <= PIN_EDGE ? outer : null;
  }];
}

const out = new URL("../apps/mobile/assets/map/", import.meta.url);
mkdirSync(out, { recursive: true });
const write = (name, picture) => {
  for (const scale of SCALES) writeFileSync(new URL(`${name}${scale === 1 ? "" : `@${scale}x`}.png`, out), draw(...picture, scale));
};
for (const [mode, m] of Object.entries(MODES)) {
  write(`exit-${mode}`, plate({ width: 18, height: 18, radius: 5, border: 4 / 3, fill: m.exit, edge: m.edge }));
  write(`picked-exit-${mode}`, plate({ width: 28, height: 28, radius: 7, border: 2, fill: m.picked, edge: m.pickedEdge }));
  write(`pin-${mode}`, pin({ fill: m.pin, edge: m.edge, hole: m.hole }));
  for (const [line, fill] of [...lines, ["LRT", LRT]]) {
    write(`plate-${line.toLowerCase()}-${mode}`, plate({ width: 40, height: 20, radius: 5, border: 4 / 3, fill, edge: m.edge }));
  }
}
