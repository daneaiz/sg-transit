// Draws the plates behind station numbers and exit letters on the Explore map, its pin, the mark of a shortcut, and the arrow on the rider's dot, as apps/mobile/assets/map/*.png.
// Run `node scripts/build-map-icons.mjs` after changing a colour here or a line in packages/shared/src/mrt.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

/** 1 is only there because every image needs it: phones take the sharper one. */
const SCALES = [1, 3];
const SAMPLES = 4;
const LRT = "#6b6c72";
/** The red of the rider's dot. */
const ALERT = "#e14535";

const mrt = readFileSync(new URL("../packages/shared/src/mrt.ts", import.meta.url), "utf8");
const lines = [...mrt.matchAll(/code: "(\w+)", name: "[^"]+", color: "(#\w+)"/g)].map((m) => [m[1], m[2]]);
if (lines.length === 0) throw new Error("no line colours found");

// The stem is grey on the dark map, where a light one is lost in the white dot of the stop.
const MODES = {
  light: { edge: "#ffffff", exit: "#566575", picked: "#fed415", pickedEdge: "#152238", pin: "#152238", stem: "#152238", hole: "#ffffff" },
  dark: { edge: "#0f1928", exit: "#a3b3c2", picked: "#fed415", pickedEdge: "#0f1928", pin: "#edf2f6", stem: "#7d8ea0", hole: "#152238" },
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

const HEAD = { x: 19, y: 19, r: 16.3 }, PIN_EDGE = 2.7, STEM = 2, FOOT = 48.7;
/** The bus stop sign, on a grid of 24: its pole, foot and the line on its board, and the board's edge. */
const SIGN = { scale: 0.77, x: 11.7, y: 12, lines: [[7.5, 1.8, 7.5, 22], [4.5, 22, 10.5, 22], [11.5, 8.75, 14.5, 8.75]], board: [7.5, 5, 18.5, 12.5, 1.5] };

function toLine(x, y, [x1, y1, x2, y2]) {
  const along = Math.min(1, Math.max(0, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
  return Math.hypot(x - x1 - along * (x2 - x1), y - y1 - along * (y2 - y1));
}

function onSign(px, py) {
  const [x, y] = [(px - HEAD.x) / SIGN.scale + SIGN.x, (py - HEAD.y) / SIGN.scale + SIGN.y];
  if (SIGN.lines.some((l) => toLine(x, y, l) <= 1)) return true;
  const [left, top, right, bottom, r] = SIGN.board;
  // Square on the side of the pole, which hides its corners.
  const dx = Math.abs(x - (left + right) / 2) - (right - left) / 2 + r, dy = Math.abs(y - (top + bottom) / 2) - (bottom - top) / 2 + r;
  return Math.abs(Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r) <= 1;
}

/** A round marker with a bus stop's sign in it, on a stem, 38 by 52. */
function pin({ fill, stem, edge, hole }) {
  const [inner, stalk, outer, sign] = [rgb(fill), rgb(stem), rgb(edge), rgb(hole)];
  return [38, 52, (x, y) => {
    const far = Math.hypot(x - HEAD.x, y - HEAD.y) - HEAD.r;
    if (far <= 0) return onSign(x, y) ? sign : inner;
    if (far <= PIN_EDGE) return outer;
    return toLine(x, y, [HEAD.x, HEAD.y, HEAD.x, FOOT - STEM]) <= STEM ? stalk : null;
  }];
}

/** A shortcut's mark: an arrow cutting between two blocks, on a grid of 24 shown 14 wide, in a circle with an edge. As ShortcutIcon in the app. */
const MARK = { size: 28, edge: 2.5, icon: 14, blocks: [[2, 2], [14, 14]], lines: [[4, 20, 20, 4], [13, 4, 20, 4], [20, 4, 20, 11]] };

function shortcut({ pin: fill, hole }) {
  const [inner, outer] = [rgb(fill), rgb(hole)];
  const { size, edge, icon, blocks, lines } = MARK;
  const mid = size / 2;
  return [size, size, (px, py) => {
    const far = Math.hypot(px - mid, py - mid);
    if (far > mid) return null;
    if (far > mid - edge) return outer;
    const [x, y] = [px, py].map((v) => ((v - mid) * 24) / icon + 12);
    return lines.some((l) => toLine(x, y, l) <= 1.2) || blocks.some(([l, t]) => inBox(x - l, y - t, 8, 8, 0, 2)) ? outer : inner;
  }];
}

/** Points up, just clear of the rider's dot. 48 square, with the dot in the middle, to turn around it. */
const FACING = { size: 48, tip: 4.4, foot: 10.4, half: 4.8, round: 0.9 };

function facing(fill) {
  const color = rgb(fill);
  const { size, tip, foot, half, round } = FACING;
  const mid = size / 2;
  const sides = [[mid, tip, mid - half, foot], [mid, tip, mid + half, foot], [mid - half, foot, mid + half, foot]];
  return [size, size, (x, y) => {
    const inside = y <= foot && Math.abs(x - mid) * (foot - tip) <= (y - tip) * half;
    return inside || sides.some((l) => toLine(x, y, l) <= round) ? color : null;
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
  // For the light app, which has no yellow.
  write(`plain-exit-${mode}`, plate({ width: 28, height: 28, radius: 7, border: 2, fill: m.pin, edge: m.edge }));
  write(`pin-${mode}`, pin({ fill: m.pin, stem: m.stem, edge: m.edge, hole: m.hole }));
  write(`shortcut-${mode}`, shortcut(m));
  for (const [line, fill] of [...lines, ["LRT", LRT]]) {
    write(`plate-${line.toLowerCase()}-${mode}`, plate({ width: 40, height: 20, radius: 5, border: 4 / 3, fill, edge: m.edge }));
  }
}
write("facing", facing(ALERT));
