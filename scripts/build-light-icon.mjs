// Draws the light app's icon and splash picture: a bus stop's sign in white on navy, as on the app's own pins. As apps/mobile/assets/light/*.png.
// Run `node scripts/build-light-icon.mjs` after a change here.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const NAVY = "#152238";
const out = new URL("../apps/mobile/assets/light/", import.meta.url);
mkdirSync(out, { recursive: true });

/** The sign on its grid of 24, `size` tall in the middle of a square. */
const sign = (square, size, color) => {
  const scale = size / 22.2;
  // The middle of what is drawn, not of the grid.
  const [x, y] = [square / 2 - 11.5 * scale, square / 2 - 11.9 * scale];
  return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7.5 5H17a1.5 1.5 0 0 1 1.5 1.5V11a1.5 1.5 0 0 1-1.5 1.5H7.5M7.500 1.800V22M4.500 22h6M11.500 8.750h3"/></g>`;
};
const draw = (name, square, size, color, ground) => {
  const back = ground ? `<rect width="${square}" height="${square}" fill="${ground}"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${square}" height="${square}">${back}${sign(square, size, color)}</svg>`;
  const picture = sharp(Buffer.from(svg));
  // An iPhone icon may have no see-through layer.
  return (ground ? picture.flatten({ background: ground }).removeAlpha() : picture).png().toFile(fileURLToPath(new URL(name, out)));
};
await draw("icon.png", 1024, 600, "#ffffff", NAVY);
// Android trims the edges to a shape of its own.
await draw("icon-front.png", 1024, 430, "#ffffff");
await draw("splash.png", 1024, 900, NAVY);
