// Draws the plates behind station numbers and exit letters on the Explore map, as apps/mobile/assets/map/*.png.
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
  light: { edge: "#ffffff", exit: "#566575", picked: "#152238", pickedEdge: "#ffffff" },
  dark: { edge: "#0f1928", exit: "#a3b3c2", picked: "#edf2f6", pickedEdge: "#152238" },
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

/** A rounded box with an edge around it. Sizes in points. */
function plate({ width, height, radius, border, fill, edge }, scale) {
  const [w, h] = [width * scale, height * scale];
  const [inner, outer] = [rgb(fill), rgb(edge)];
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = [0];
    for (let x = 0; x < w; x++) {
      let covered = 0, filled = 0;
      for (let i = 0; i < SAMPLES * SAMPLES; i++) {
        const at = [x + ((i % SAMPLES) + 0.5) / SAMPLES, y + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES];
        if (inBox(...at, w, h, 0, radius * scale)) covered++;
        if (inBox(...at, w, h, border * scale, (radius - border) * scale)) filled++;
      }
      const share = covered ? filled / covered : 0;
      row.push(...inner.map((c, i) => Math.round(c * share + outer[i] * (1 - share))), Math.round((covered * 255) / SAMPLES ** 2));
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

const out = new URL("../apps/mobile/assets/map/", import.meta.url);
mkdirSync(out, { recursive: true });
const write = (name, look) => {
  for (const scale of SCALES) writeFileSync(new URL(`${name}${scale === 1 ? "" : `@${scale}x`}.png`, out), plate(look, scale));
};
for (const [mode, m] of Object.entries(MODES)) {
  write(`exit-${mode}`, { width: 18, height: 18, radius: 5, border: 4 / 3, fill: m.exit, edge: m.edge });
  write(`picked-exit-${mode}`, { width: 28, height: 28, radius: 7, border: 2, fill: m.picked, edge: m.pickedEdge });
  for (const [line, fill] of [...lines, ["LRT", LRT]]) {
    write(`plate-${line.toLowerCase()}-${mode}`, { width: 40, height: 20, radius: 5, border: 4 / 3, fill, edge: m.edge });
  }
}
